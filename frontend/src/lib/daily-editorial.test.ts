import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dailyEditorial } from './daily-editorial.ts';
test('daily editorial is stable within the HCM date and rotates at its midnight', () => {
  assert.equal(
    dailyEditorial(new Date('2026-10-18T17:00:00Z')),
    dailyEditorial(new Date('2026-10-19T16:59:59Z')),
  );
  assert.notEqual(
    dailyEditorial(new Date('2026-10-19T16:59:59Z')),
    dailyEditorial(new Date('2026-10-19T17:00:00Z')),
  );
});
