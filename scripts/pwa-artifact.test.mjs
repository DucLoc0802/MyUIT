import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { synchronizeWorkerArtifact } from './pwa-artifact.mjs';

test('normal Next public worker remains the deployable artifact', () => {
  mkdirSync(resolve('.tools/campus-phase25'), { recursive: true });
  const frontend = mkdtempSync(resolve('.tools/campus-phase25/pwa-normal-'));
  mkdirSync(join(frontend, 'public'));
  writeFileSync(join(frontend, 'public/sw.js'), 'complete-worker');
  assert.deepEqual(synchronizeWorkerArtifact(frontend), ['public/sw.js']);
});

test('adapter artifact replaces its early worker with the finalized worker', () => {
  mkdirSync(resolve('.tools/campus-phase25'), { recursive: true });
  const frontend = mkdtempSync(resolve('.tools/campus-phase25/pwa-adapter-'));
  mkdirSync(join(frontend, 'public'));
  mkdirSync(join(frontend, '.next/output/static'), { recursive: true });
  writeFileSync(
    join(frontend, '.next/output/config.json'),
    JSON.stringify({ version: 3 }),
  );
  writeFileSync(
    join(frontend, '.next/output/static/sw.js'),
    'early-worker-without-chunks',
  );
  writeFileSync(
    join(frontend, 'public/sw.js'),
    'complete-worker-with-current-chunks',
  );
  assert.deepEqual(synchronizeWorkerArtifact(frontend), [
    'public/sw.js',
    '.next/output/static/sw.js',
  ]);
  assert.equal(
    readFileSync(join(frontend, '.next/output/static/sw.js'), 'utf8'),
    'complete-worker-with-current-chunks',
  );
});
