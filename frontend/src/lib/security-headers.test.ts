import { test } from 'node:test';
import assert from 'node:assert/strict';
import config from '../../next.config.ts';

test('React development debugging is allowed without weakening production CSP', async () => {
  const original = process.env.NODE_ENV;
  try {
    for (const environment of [
      'development',
      'production',
      'test',
      undefined,
    ]) {
      if (environment === undefined)
        Reflect.deleteProperty(process.env, 'NODE_ENV');
      else Reflect.set(process.env, 'NODE_ENV', environment);
      const routes = await config.headers!();
      const csp = routes
        .find((route) => route.source === '/:path*')
        ?.headers.find(
          (header) => header.key === 'Content-Security-Policy',
        )?.value;
      assert.ok(csp);
      assert.equal(
        csp.includes("'unsafe-eval'"),
        environment === 'development',
      );
      assert.ok(csp.includes("object-src 'none'"));
      assert.ok(csp.includes("frame-ancestors 'none'"));
      assert.ok(csp.includes("connect-src 'self'"));
    }
  } finally {
    if (original === undefined) Reflect.deleteProperty(process.env, 'NODE_ENV');
    else Reflect.set(process.env, 'NODE_ENV', original);
  }
});
