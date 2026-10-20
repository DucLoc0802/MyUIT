import { parentPort, workerData } from 'node:worker_threads';
import { parseTimetable } from './timetable.rules';
const data = workerData as { bytes: Uint8Array; periodMinutes: number };
void parseTimetable(Buffer.from(data.bytes), data.periodMinutes).then(
  (sections) => parentPort?.postMessage({ sections }),
  (error: unknown) =>
    parentPort?.postMessage({
      error: error instanceof Error ? error.message : 'Không đọc được tệp.',
    }),
);
