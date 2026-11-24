/* Generated with each production build. Only same-origin app resources are cached. */
const VERSION = '__MYUIT_VERSION__';
const CACHE = 'myuit-app-' + VERSION;
const PRECACHE = /*__MYUIT_PRECACHE__*/ [];
const APP_ROUTES = PRECACHE.filter((path) => !path.includes('.'));
function usable(path, response) {
  if (!response?.ok) return false;
  const content = response.headers.get('Content-Type') || '';
  if (APP_ROUTES.includes(path) || /^\/(?:goals|courses)\/[^/]+$/.test(path))
    return (
      response.headers.get('X-MyUIT-Build') === VERSION &&
      content.includes('text/html')
    );
  const extension = path.split('.').at(-1);
  const expected = {
    js: 'javascript',
    css: 'text/css',
    webmanifest: 'json',
    svg: 'image/svg+xml',
    png: 'image/png',
    woff2: 'woff2',
  }[extension];
  return expected ? content.includes(expected) : !content.includes('text/html');
}
async function prepareCache(repair = false) {
  const cache = await caches.open(CACHE);
  for (const path of PRECACHE) {
    if (repair && usable(path, await cache.match(path))) continue;
    const response = await fetch(new Request(path, { cache: 'reload' }));
    if (!usable(path, response))
      throw new Error('Precache failed or build mismatch: ' + path);
    await cache.put(path, response);
  }
}
async function offlineStatus() {
  const cache = await caches.open(CACHE);
  const missing = (
    await Promise.all(
      PRECACHE.map(async (path) =>
        usable(path, await cache.match(path)) ? null : path,
      ),
    )
  ).filter(Boolean);
  return {
    type: 'OFFLINE_STATUS',
    version: VERSION,
    ready: missing.length === 0,
    missing: missing.length,
  };
}
function preserveWorkerLocation(response, request) {
  // Turbopack carries bootstrap configuration in the worker URL fragment.
  // Cached Response.url lacks that fragment. A synthetic response has no URL,
  // so the browser keeps the original worker URL including its configuration.
  return request.destination === 'worker' ||
    request.destination === 'sharedworker'
    ? new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
      })
    : response;
}
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      // A failed app shell prevents activation; no partial-success offline promise.
      try {
        await prepareCache();
      } catch (error) {
        await caches.delete(CACHE);
        throw error;
      }
    })(),
  );
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      // Keep one previous version for a tab still using its immutable chunks.
      const keys = (await caches.keys()).filter((k) =>
        k.startsWith('myuit-app-'),
      );
      const previous = keys.filter((k) => k !== CACHE).at(-1);
      await Promise.all(
        keys
          .filter((k) => k !== CACHE && k !== previous)
          .map((k) => caches.delete(k)),
      );
      await self.clients.claim();
    })(),
  );
});
self.addEventListener('message', (event) => {
  if (
    event.data?.type === 'CHECK_OFFLINE' ||
    event.data?.type === 'REPAIR_OFFLINE'
  ) {
    event.waitUntil(
      (async () => {
        let error = false;
        if (event.data.type === 'REPAIR_OFFLINE') {
          try {
            await prepareCache(true);
          } catch {
            error = true;
          }
        }
        const status = { ...(await offlineStatus()), error };
        event.ports[0]?.postMessage(status);
      })(),
    );
  }
  if (event.data?.type === 'ACTIVATE_SAFELY')
    event.waitUntil(
      (async () => {
        const clients = await self.clients.matchAll({
          type: 'window',
          includeUncontrolled: true,
        });
        // A page must first check its dirty state and outstanding writes. Other tabs
        // must be closed, including uncontrolled tabs, before replacing this worker.
        const independent = clients.filter((client) => {
          const path = new URL(client.url).pathname;
          return !(
            client.frameType === 'nested' &&
            (path === '/gis' || path.startsWith('/gis/'))
          );
        });
        if (independent.length === 1) await self.skipWaiting();
        else event.source?.postMessage({ type: 'UPDATE_BLOCKED' });
      })(),
    );
});
self.addEventListener('fetch', (event) => {
  const request = event.request,
    url = new URL(request.url);
  if (
    request.method !== 'GET' ||
    url.origin !== self.location.origin ||
    url.pathname === '/sw.js'
  )
    return;
  if (url.pathname === '/myuit-connectivity.txt') {
    event.respondWith(fetch(request, { cache: 'no-store', redirect: 'error' }));
    return;
  }
  if (url.pathname === '/gis' || url.pathname.startsWith('/gis/')) return;
  const documentRequest = request.mode === 'navigate';
  const staticRequest = url.pathname.startsWith('/_next/static/');
  const rsc = request.headers.get('RSC') === '1';
  const knownRoute =
    PRECACHE.includes(url.pathname) && !url.pathname.includes('.');
  const precachedAsset = PRECACHE.includes(url.pathname) && !knownRoute;
  const detailRoute = /^\/(?:goals|courses)\/[^/]+$/.test(url.pathname);
  if (!documentRequest && !staticRequest && !rsc && !precachedAsset) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      if (staticRequest || precachedAsset) {
        const cached = await cache.match(
          precachedAsset ? url.pathname : request,
        );
        if (usable(url.pathname, cached))
          return preserveWorkerLocation(cached, request);
      }
      if (staticRequest) {
        // An older tab may need a chunk from the previous build.
        for (const key of (await caches.keys()).filter(
          (k) => k.startsWith('myuit-app-') && k !== CACHE,
        )) {
          const old = await (await caches.open(key)).match(request);
          if (usable(url.pathname, old))
            return preserveWorkerLocation(old, request);
        }
      }
      if (documentRequest && (knownRoute || detailRoute)) {
        const cached = await cache.match(url.pathname);
        if (usable(url.pathname, cached)) return cached;
      }
      try {
        const response = await fetch(request);
        if (documentRequest && detailRoute && usable(url.pathname, response)) {
          await cache.put(url.pathname, response.clone());
          const pages = (await cache.keys()).filter((r) =>
            /^\/(?:goals|courses)\/[^/]+$/.test(new URL(r.url).pathname),
          );
          await Promise.all(
            pages
              .slice(0, Math.max(0, pages.length - 30))
              .map((r) => cache.delete(r)),
          );
        }
        // Never inject a different build's RSC tree into the currently running UI.
        if (
          rsc &&
          (response.headers.get('X-MyUIT-Build') !== VERSION ||
            !response.headers.get('Content-Type')?.includes('text/x-component'))
        )
          return Response.error();
        return preserveWorkerLocation(response, request);
      } catch {
        if (documentRequest && detailRoute)
          return Response.redirect(
            self.location.origin +
              '/' +
              url.pathname.split('/')[1] +
              '?offline-unavailable=1',
            302,
          );
        if (documentRequest)
          return new Response(
            '<!doctype html><html lang="vi"><meta charset="utf-8"><title>MyUIT ngoại tuyến</title><h1>Trang này chưa có sẵn ngoại tuyến</h1><p>Hãy kết nối mạng để tải trang. Dữ liệu cục bộ của bạn vẫn được giữ.</p><a href="/">Về MyUIT</a></html>',
            {
              status: 503,
              headers: { 'Content-Type': 'text/html; charset=utf-8' },
            },
          );
        return Response.error();
      }
    })(),
  );
});
