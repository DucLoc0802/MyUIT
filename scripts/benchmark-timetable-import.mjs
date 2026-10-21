// Run after the backend build; only reads the supplied file, never connects to a database.
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { Worker } from 'node:worker_threads';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const legacyPath =
  require.resolve('../backend/dist/test/timetable-legacy.fixture.js');
const {
  readTimetableWorkbook,
} = require('../backend/dist/src/timetable/timetable-workbook.js');
const file = process.argv[2];
if (!file)
  throw new Error(
    'Usage: node scripts/benchmark-timetable-import.mjs <workbook.xlsx>',
  );
const bytes = await readFile(file);
async function legacyWorker() {
  const started = performance.now();
  return new Promise((resolve, reject) => {
    const worker = new Worker(
      `
      const { parentPort, workerData } = require('node:worker_threads');
      const { parseTimetable } = require(workerData.legacyPath);
      const started = performance.now();
      parseTimetable(Buffer.from(workerData.bytes), 45).then(sections => parentPort.postMessage({ sections, parseMs: performance.now() - started }), error => { throw error; });
    `,
      {
        eval: true,
        workerData: { bytes, legacyPath },
        resourceLimits: { maxOldGenerationSizeMb: 192 },
      },
    );
    const timer = setTimeout(() => {
      void worker.terminate();
      reject(new Error('Legacy worker exceeded 15 seconds'));
    }, 15000);
    worker.once('error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
    worker.once('message', (message) => {
      clearTimeout(timer);
      void worker.terminate();
      resolve({ ...message, workerTotalMs: performance.now() - started });
    });
  });
}
for (let run = 1; run <= 3; run++) {
  const legacy = await legacyWorker();
  const started = performance.now();
  const current = await readTimetableWorkbook(bytes);
  assert.deepEqual(
    JSON.parse(JSON.stringify(current.sections)),
    legacy.sections,
  );
  console.log(
    JSON.stringify({
      run,
      bytes: bytes.length,
      sections: current.sections.length,
      legacyWorkerTotalMs: legacy.workerTotalMs,
      legacyWorkbookAndNormalizationMs: legacy.parseMs,
      currentNodeTotalMs: performance.now() - started,
      currentNodeTimings: current.timings,
      parity: true,
    }),
  );
}
