import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DateTime } from 'luxon';
import { upcomingCalendar } from './upcoming-calendar.ts';
import { parseIcs } from './ics-calendar.ts';
test('overdue ICS deadlines older than one month remain visible and completed occurrences remain excluded', () => {
  const raw =
    'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nUID:old\r\nSUMMARY:Deadline thử\r\nDTSTART:20200101T235900\r\nRRULE:FREQ=MONTHLY;COUNT=4\r\nEND:VEVENT\r\nEND:VCALENDAR';
  const event = parseIcs(raw, 'source')[0]!.event;
  event.kind = 'deadline';
  event.ics!.overrides = {
    '2020-01-01T23:59:00': { completedAt: '2020-01-01T12:00:00Z' },
  };
  const result = upcomingCalendar(
    [event],
    DateTime.fromISO('2026-11-18T09:00:00', { zone: 'Asia/Ho_Chi_Minh' }),
  );
  assert.deepEqual(result.warnings, []);
  assert.deepEqual(
    result.items.map((e) => e.date),
    ['2020-02-01', '2020-03-01', '2020-04-01'],
  );
});
