/// <reference lib="webworker" />
import { readTimetableWorkbook } from '../domain/timetable/timetable-workbook.ts';
import { annotateSections } from '../domain/timetable/section-groups';
import type {
  ImportWorkerRequest,
  ImportWorkerResponse,
} from '../domain/timetable/uit-import';
import { validateTimetableSource } from '../domain/timetable/normalized-import.ts';
import { MAX_SOURCE_BYTES } from '../domain/timetable/workbook-limits.ts';
const scope = self as unknown as DedicatedWorkerGlobalScope;
const send = (message: ImportWorkerResponse) => scope.postMessage(message);
scope.onmessage = (event: MessageEvent<ImportWorkerRequest>) => {
  if (event.data.type !== 'PARSE') return;
  void readTimetableWorkbook(new Uint8Array(event.data.buffer))
    .then((result) => {
      const annotationAt = performance.now();
      if (
        new TextEncoder().encode(JSON.stringify({ sheets: result.sheets }))
          .byteLength >
        MAX_SOURCE_BYTES - 1024
      )
        throw new Error('Dữ liệu thời khóa biểu vượt giới hạn lưu 10 MB.');
      validateTimetableSource(result.sheets);
      const sections = annotateSections(result.sections);
      send({
        type: 'SUCCESS',
        sheets: result.sheets,
        sections,
        timings: {
          ...result.timings,
          normalizationMs:
            result.timings.normalizationMs + performance.now() - annotationAt,
        },
      });
    })
    .catch((error: unknown) =>
      send({
        type: 'ERROR',
        message:
          error instanceof Error
            ? error.message
            : 'Không đọc được cấu trúc tệp Excel này.',
      }),
    );
};
send({ type: 'READY' });
