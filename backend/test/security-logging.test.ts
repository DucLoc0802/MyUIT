import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { ArgumentsHost } from '@nestjs/common';
import { ApiErrorFilter } from '../src/common/http';

test('unexpected failures log correlation without private exception text', () => {
  const logs: string[] = [];
  const original = console.error;
  let body: { requestId: string } | undefined;
  const response = {
    status: () => response,
    json: (value: { requestId: string }) => {
      body = value;
    },
  };
  try {
    console.error = (...values: unknown[]) => {
      logs.push(values.join(' '));
    };
    new ApiErrorFilter().catch(
      new Error('PRIVATE_SENTINEL_PASSWORD_AND_NOTE'),
      {
        switchToHttp: () => ({ getResponse: () => response }),
      } as unknown as ArgumentsHost,
    );
    assert.ok(body?.requestId);
    assert.equal(logs.length, 1);
    assert.ok(!logs.join().includes('PRIVATE_SENTINEL'));
    assert.ok(logs.join().includes(body.requestId));
  } finally {
    console.error = original;
  }
});
