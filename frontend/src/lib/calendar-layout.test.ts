import test from 'node:test';
import assert from 'node:assert/strict';
import { arrangeIntervals } from './calendar-layout.ts';
const event = (id: string, start: string, end: string) => ({ id, start, end });
test('overlapping intervals use separate lanes; touching intervals reuse a lane', () => {
  const arranged = arrangeIntervals([
    event('later', '10:00', '11:00'),
    event('first', '09:00', '10:00'),
    event('middle', '09:30', '10:30'),
  ]);
  assert.deepEqual(
    arranged.map(({ event, lane, lanes }) => [event.id, lane, lanes]),
    [
      ['first', 0, 2],
      ['middle', 1, 2],
      ['later', 0, 2],
    ],
  );
});
test('independent overlap groups regain full width, including midnight and short events', () => {
  const arranged = arrangeIntervals([
    event('a', '00:00', '00:15'),
    event('b', '00:05', '00:10'),
    event('c', '23:30', '23:59'),
  ]);
  assert.deepEqual(
    arranged.map(({ event, lanes }) => [event.id, lanes]),
    [
      ['a', 2],
      ['b', 2],
      ['c', 1],
    ],
  );
});
