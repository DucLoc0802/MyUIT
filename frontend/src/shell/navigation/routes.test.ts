import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import {
  campusHref,
  requestedRoom,
  normalizeRoomCode,
  isCampusMessage,
  isGisPath,
  navigation,
  dockRoutes,
} from './routes.ts';
test('campus links preserve unknown locations, normalize safely and never substitute rooms', () => {
  assert.equal(normalizeRoomCode(' b4 . 10 '), 'B4.10');
  assert.equal(campusHref(' B4.10 '), '/campus-map?room=B4.10');
  assert.equal(requestedRoom('?room=UNKNOWN+42'), 'UNKNOWN 42');
  assert.equal(requestedRoom('?room='), null);
  assert.equal(requestedRoom('?room=%E0%A4%A'), '�%A');
});
test('bridge validates versions, lengths, directions and safe GIS routes', () => {
  assert.ok(
    isCampusMessage({
      version: 1,
      type: 'FOCUS_LOCATION',
      requestId: 'a',
      roomCode: 'B4.10',
    }),
  );
  for (const v of [
    null,
    [],
    { version: 2, type: 'GIS_READY' },
    { version: 2, type: 'OPEN_CAMPUS_SERVICES' },
    { version: 1, type: 'CAMPUS_SERVICES_STATE', open: 'true' },
    { version: 1, type: 'FOCUS_LOCATION', requestId: 'a', roomCode: '' },
    { version: 1, type: 'SET_THEME', theme: 'bad' },
    { version: 1, type: 'RESTORE_VIEW', path: '//evil.test' },
    {
      version: 1,
      type: 'VIEW_CHANGED',
      path: '/',
      orbit: 3,
      target: '0',
      fov: '4',
    },
  ])
    assert.equal(isCampusMessage(v), false);
  assert.ok(isGisPath('/hotspot/B/138'));
  assert.ok(isGisPath('/scene/0-cng-a'));
  assert.ok(isCampusMessage({ version: 1, type: 'OPEN_CAMPUS_SERVICES' }));
  assert.ok(
    isCampusMessage({ version: 1, type: 'CAMPUS_SERVICES_STATE', open: false }),
  );
  assert.equal(isGisPath('/../../settings'), false);
});
test('one navigation registry resolves every dock action to existing pages', () => {
  assert.ok(!navigation.some((n) => String(n.href) === '/campus-day'));
  for (const href of dockRoutes) {
    assert.ok(navigation.some((n) => n.href === href));
    assert.ok(
      readFileSync(
        new URL(
          `../../app${href === '/' ? '' : href}/page.tsx`,
          import.meta.url,
        ),
        'utf8',
      ),
    );
  }
});
test('safe PWA activation ignores its GIS iframe but still blocks another MyUIT tab', async () => {
  const source = readFileSync(
    new URL('../../../../scripts/service-worker.js', import.meta.url),
    'utf8',
  );
  for (const extraTab of [false, true]) {
    let activated = false,
      blocked = false;
    const handlers: Record<string, (event: unknown) => void> = {};
    const clients = [
      { url: 'https://myuit.test/', frameType: 'top-level' },
      { url: 'https://myuit.test/gis/hotspot/B/138', frameType: 'nested' },
      ...(extraTab
        ? [{ url: 'https://myuit.test/academic', frameType: 'top-level' }]
        : []),
    ];
    runInNewContext(source, {
      URL,
      self: {
        addEventListener: (name: string, handler: (event: unknown) => void) => {
          handlers[name] = handler;
        },
        clients: { matchAll: async () => clients },
        skipWaiting: async () => {
          activated = true;
        },
      },
    });
    let work: Promise<void> = Promise.resolve();
    handlers.message!({
      data: { type: 'ACTIVATE_SAFELY' },
      source: {
        postMessage: () => {
          blocked = true;
        },
      },
      waitUntil: (promise: Promise<void>) => {
        work = promise;
      },
    });
    await work;
    assert.equal(activated, !extraTab);
    assert.equal(blocked, extraTab);
  }
});
