import { test } from 'node:test';
import assert from 'node:assert/strict';
import { eveningDays, isEvening } from './evening-schedule.ts';
import { attributionUrl } from '../../config/developer.ts';
import type { CalendarEvent } from '../calendar/calendar-event.types.ts';
const event = (
  id: string,
  start: string,
  end: string,
  date = '2026-10-05',
): CalendarEvent => ({
  id,
  title: id,
  start,
  end,
  date,
  location: '',
  category: 'personal',
});
test('18:00 boundary is half-open: ending at the boundary remains daytime, crossings belong to evening once with unchanged times', () => {
  assert.equal(isEvening(event('end', '17:00', '18:00')), false);
  assert.equal(isEvening(event('begin', '18:00', '19:00')), true);
  const crossing = event('cross', '17:30', '18:30');
  assert.equal(isEvening(crossing), true);
  assert.equal(isEvening(event('late', '23:00', '23:59')), true);
  const [day] = eveningDays([crossing], ['2026-10-05']);
  assert.equal(day!.visible[0], crossing);
  assert.equal(crossing.start, '17:30');
  assert.equal(crossing.end, '18:30');
});
test('zero/one/two/overflow days retain every event, stable chronological order, expanded recurrence dates and source data', () => {
  const source = [
    event('c', '20:00', '21:00'),
    event('b', '19:00', '20:00'),
    event('a', '18:00', '19:00'),
    event('d', '18:00', '19:00', '2026-10-06'),
  ];
  const snapshot = structuredClone(source);
  for (let count = 0; count <= 3; count++) {
    const [day] = eveningDays(source.slice(0, count), ['2026-10-05']);
    assert.equal(day!.visible.length, Math.min(2, count));
    assert.equal(day!.remaining.length, Math.max(0, count - 2));
    assert.equal(day!.visible.length + day!.remaining.length, count);
  }
  const days = eveningDays(source, ['2026-10-05', '2026-10-06', '2026-10-07']);
  assert.deepEqual(
    days.map((d) => d.all.map((e) => e.id)),
    [['a', 'b', 'c'], ['d'], []],
  );
  assert.deepEqual(source, snapshot);
});
test('optional author links accept absolute HTTP(S) URLs and reject empty, malformed and executable protocols', () => {
  assert.equal(
    attributionUrl('https://example.com/author'),
    'https://example.com/author',
  );
  assert.equal(attributionUrl('http://example.com'), 'http://example.com/');
  for (const value of [
    '',
    'relative/path',
    'javascript:alert(1)',
    'data:text/html,test',
    'mailto:test@example.com',
  ])
    assert.equal(attributionUrl(value), undefined);
});
