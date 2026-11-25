import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseLocalTimetable } from '../../features/registration/uit-import-task.ts';
import { localImportPreview } from './uit-import.ts';
import type { PlannerImport } from '../registration-plans/registration-planner.ts';
class FakeWorker {
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onerror: (() => void) | null = null;
  onmessageerror: (() => void) | null = null;
  terminated = false;
  transferred = false;
  postMessage(_value: unknown, transfer: unknown[]) {
    this.transferred = transfer[0] instanceof ArrayBuffer;
  }
  terminate() {
    this.terminated = true;
  }
  emit(data: unknown) {
    this.onmessage?.({ data });
  }
}
const file = () => new File(['PK fixture'], 'fixture.xlsx');
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
const success = {
  type: 'SUCCESS',
  sheets: [],
  sections: [],
  timings: { workbookMs: 12, normalizationMs: 3 },
};
test('worker protocol transfers the buffer and terminates after success', async () => {
  const worker = new FakeWorker();
  const task = parseLocalTimetable(file(), new AbortController().signal, {
    createWorker: () => worker as unknown as Worker,
  });
  await tick();
  worker.emit({ type: 'READY' });
  worker.emit(success);
  assert.equal((await task).timings.workbookMs, 12);
  assert.ok(worker.transferred && worker.terminated);
});
test('abort and timeout terminate workers; late results cannot settle canceled work', async () => {
  const worker = new FakeWorker(),
    controller = new AbortController();
  const task = parseLocalTimetable(file(), controller.signal, {
    createWorker: () => worker as unknown as Worker,
  });
  const rejected = assert.rejects(task, { name: 'AbortError' });
  await tick();
  controller.abort();
  worker.emit(success);
  await rejected;
  assert.ok(worker.terminated);
  const next = new FakeWorker();
  await assert.rejects(
    parseLocalTimetable(file(), new AbortController().signal, {
      createWorker: () => next as unknown as Worker,
      timeoutMs: 5,
    }),
    /vượt thời hạn/,
  );
  assert.ok(next.terminated);
});
test('format, empty file, oversize and worker resource errors are distinct', async () => {
  const signal = new AbortController().signal;
  await assert.rejects(
    parseLocalTimetable(new File(['abc'], 'a.csv'), signal),
    /Chỉ hỗ trợ/,
  );
  await assert.rejects(
    parseLocalTimetable(new File([], 'a.xlsx'), signal),
    /2 MB/,
  );
  await assert.rejects(
    parseLocalTimetable(
      new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'a.xlsx'),
      signal,
    ),
    /2 MB/,
  );
  const worker = new FakeWorker();
  const task = parseLocalTimetable(file(), signal, {
    createWorker: () => worker as unknown as Worker,
  });
  const rejected = assert.rejects(task, /tài nguyên/);
  await tick();
  worker.onerror?.();
  await rejected;
  assert.ok(worker.terminated);
});
test('local preview preserves alternating weeks, HT2, LT/TH checks and source-only conflict scope', () => {
  const base = {
    courseCode: 'SYN001',
    name: 'Môn thử nghiệm',
    format: 'LT',
    theoryCode: '',
    lecturer: '',
    credits: '',
    semester: '',
    academicYear: '',
    startDate: '2026-09-07',
    endDate: '2026-10-10',
    weekInterval: 2,
    scheduleStatus: 'fixed' as const,
    issues: [],
    meetings: [
      {
        weekday: 2,
        periods: [1, 2],
        start: '07:30',
        end: '09:00',
        location: 'A',
      },
    ],
  };
  const imported: PlannerImport = {
    id: 'local:fixture',
    fileName: 'a.xlsx',
    selectedCodes: [],
    sections: [
      { ...base, code: 'SYN001.R11' },
      { ...base, code: 'SYN002.R11', courseCode: 'SYN002' },
      {
        ...base,
        code: 'SYN001.R11.1',
        format: 'HT2',
        theoryCode: 'SYN001.R11',
        scheduleStatus: 'lecturer_arranged',
        meetings: [],
      },
    ],
  };
  const value = localImportPreview(
    imported,
    imported.sections.map((s) => s.code),
  );
  assert.equal(value.occurrences.length, 6);
  assert.equal(value.conflicts.length, 3);
  assert.deepEqual(value.unresolved, ['SYN001.R11.1']);
  assert.equal(value.conflictCheckComplete, false);
});
