import { test } from 'node:test';
import assert from 'node:assert/strict';
import { weekMonday, weekDates, periodTimes } from './weekly-events.ts';
test('selected ISO weekdays remain finite in the visible week across year and month boundaries', () => {
  assert.equal(weekMonday('2027-01-03'), '2026-12-28');
  assert.deepEqual(weekDates('2026-12-28', [7, 1, 3]), [
    '2026-12-28',
    '2026-12-30',
    '2027-01-03',
  ]);
  assert.deepEqual(weekDates(weekMonday('2026-10-25'), [1, 3]), [
    '2026-10-19',
    '2026-10-21',
  ]);
});
test('period selection keeps reference start/end inclusive, including single periods and breaks', () => {
  assert.deepEqual(periodTimes(3, 3), { start: '09:10', end: '09:55' });
  assert.deepEqual(periodTimes(5, 6), { start: '10:55', end: '13:45' });
  assert.deepEqual(periodTimes(1, 10), { start: '07:30', end: '17:10' });
  assert.throws(() => periodTimes(6, 3));
  assert.throws(() => periodTimes(0, 1));
  assert.throws(() => periodTimes(1, 11));
});
