import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runtimeConfig } from '../src/config';

test('runtime config rejects invalid deployment origins and bind settings without echoing values', () => {
  assert.deepEqual(runtimeConfig({}), {
    webOrigin: 'http://localhost:3000',
    port: 3001,
    host: '127.0.0.1',
  });
  for (const WEB_ORIGIN of [
    'https://frontend.example/path',
    'https://user:PRIVATE_SENTINEL@frontend.example',
    'https://frontend.example?private=PRIVATE_SENTINEL',
    'https://frontend.example#fragment',
    'javascript:alert(1)',
    'https://frontend.example/',
  ]) {
    assert.throws(
      () => runtimeConfig({ WEB_ORIGIN }),
      (error) =>
        error instanceof Error && !error.message.includes('PRIVATE_SENTINEL'),
    );
  }
  assert.throws(() =>
    runtimeConfig({
      NODE_ENV: 'production',
      WEB_ORIGIN: 'http://frontend.example',
      DATABASE_URL: 'configured',
    }),
  );
  assert.throws(() =>
    runtimeConfig({
      NODE_ENV: 'production',
      WEB_ORIGIN: 'https://frontend.example',
    }),
  );
  assert.throws(() => runtimeConfig({ PORT: '0' }));
  assert.throws(() => runtimeConfig({ PORT: 'NaN' }));
  assert.throws(() => runtimeConfig({ HOST: 'untrusted-host' }));
  assert.equal(
    runtimeConfig({
      NODE_ENV: 'production',
      WEB_ORIGIN: 'https://frontend.example',
      DATABASE_URL: 'configured',
      HOST: '0.0.0.0',
      PORT: '8080',
    }).host,
    '0.0.0.0',
  );
});
