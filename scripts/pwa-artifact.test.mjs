import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { synchronizeWorkerArtifact } from './pwa-artifact.mjs';

test('the worker bypasses GIS and never answers the live reachability probe from cache', async () => {
  const handlers = new Map();
  const origin = 'https://myuit.test';
  let attempts = 0;
  runInNewContext(
    readFileSync(new URL('./service-worker.js', import.meta.url), 'utf8'),
    {
      URL,
      self: {
        location: { origin },
        addEventListener: (type, handler) => handlers.set(type, handler),
      },
      fetch: async (request, options) => {
        attempts++;
        assert.equal(new URL(request.url).pathname, '/myuit-connectivity.txt');
        assert.equal(options.cache, 'no-store');
        assert.equal(options.redirect, 'error');
        throw new Error('network unavailable');
      },
    },
  );
  const fetchEvent = (path) => {
    let response;
    handlers.get('fetch')({
      request: { method: 'GET', url: origin + path, mode: 'navigate' },
      respondWith: (value) => {
        response = value;
      },
    });
    return response;
  };
  assert.equal(fetchEvent('/gis/'), undefined);
  assert.equal(fetchEvent('/gis/data/model.glb'), undefined);
  await assert.rejects(
    fetchEvent('/myuit-connectivity.txt'),
    /network unavailable/,
  );
  assert.equal(attempts, 1);
});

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
