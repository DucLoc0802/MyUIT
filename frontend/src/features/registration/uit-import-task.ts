import type {
  ImportTimings,
  ImportWorkerRequest,
  ImportWorkerResponse,
} from '../../domain/timetable/uit-import';
import { MAX_WORKBOOK_BYTES } from '../../domain/timetable/workbook-limits.ts';

// Includes a cold worker download on slower networks; never leave a worker running indefinitely.
export const IMPORT_TIMEOUT_MS = 45_000;
export function parseLocalTimetable(
  file: File,
  signal: AbortSignal,
  options?: { createWorker?: () => Worker; timeoutMs?: number },
) {
  const started = performance.now();
  return new Promise<{
    result: Extract<ImportWorkerResponse, { type: 'SUCCESS' }>;
    timings: ImportTimings;
  }>((resolve, reject) => {
    let worker: Worker | undefined;
    let settled = false;
    let readAt = started;
    const cleanup = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
      worker?.terminate();
    };
    const fail = (error: Error) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(error);
    };
    const cancel = () =>
      fail(new DOMException('Đã hủy đọc tệp.', 'AbortError'));
    const timer = setTimeout(
      () =>
        fail(
          new Error(
            'Quá trình đọc tệp vượt thời hạn 45 giây. Bạn có thể thử lại hoặc chọn tệp khác.',
          ),
        ),
      options?.timeoutMs ?? IMPORT_TIMEOUT_MS,
    );
    signal.addEventListener('abort', cancel, { once: true });
    if (signal.aborted) {
      cancel();
      return;
    }
    if (!/\.xlsx$/i.test(file.name)) {
      fail(new Error('Chỉ hỗ trợ tệp Excel .xlsx.'));
      return;
    }
    if (file.name.length > 200) {
      fail(new Error('Tên tệp vượt 200 ký tự. Vui lòng rút ngắn tên tệp.'));
      return;
    }
    if (!file.size || file.size > MAX_WORKBOOK_BYTES) {
      fail(new Error('Chọn tệp .xlsx tối đa 2 MB.'));
      return;
    }
    void file
      .arrayBuffer()
      .then((buffer) => {
        if (settled) return;
        readAt = performance.now();
        worker =
          options?.createWorker?.() ??
          new Worker(
            new URL('../../workers/uit-timetable.worker.ts', import.meta.url),
            { type: 'module' },
          );
        worker.onerror = () =>
          fail(
            new Error(
              'Bộ đọc Excel gặp lỗi hoặc không đủ tài nguyên. Hãy thử lại hoặc chọn tệp nhỏ hơn.',
            ),
          );
        worker.onmessageerror = () =>
          fail(
            new Error(
              'Không nhận được kết quả từ bộ đọc Excel. Vui lòng thử lại.',
            ),
          );
        let readyAt = readAt;
        worker.onmessage = (event: MessageEvent<ImportWorkerResponse>) => {
          if (settled) return;
          const message = event.data;
          if (message.type === 'READY') {
            readyAt = performance.now();
            worker!.postMessage(
              { type: 'PARSE', buffer } satisfies ImportWorkerRequest,
              [buffer],
            );
          } else if (message.type === 'ERROR') fail(new Error(message.message));
          else if (message.type === 'SUCCESS') {
            settled = true;
            cleanup();
            resolve({
              result: message,
              timings: {
                ...message.timings,
                fileReadMs: readAt - started,
                workerStartupMs: readyAt - readAt,
                totalMs: performance.now() - started,
              },
            });
          }
        };
      })
      .catch((error: unknown) =>
        fail(
          error instanceof Error
            ? error
            : new Error('Không đọc được tệp đã chọn.'),
        ),
      );
  });
}
