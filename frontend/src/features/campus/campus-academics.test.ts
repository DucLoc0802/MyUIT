import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DateTime } from 'luxon';
import { campusTeaching } from './campus-academics.ts';
import { parseIcs } from '../../domain/calendar/ics-calendar.ts';
import { expandLocalCalendar } from '../../domain/calendar/local-calendar.ts';
import { resolveCampusLocation } from '../../../../shared/campus-location.ts';
import type { CalendarEvent } from '../../domain/calendar/calendar-event.types.ts';
const zone = 'Asia/Ho_Chi_Minh';
const millis = (value: string) => DateTime.fromISO(value, { zone }).toMillis();
test('campus selector consumes real Portal fixture occurrences without deriving weekdays', () => {
  const parsed = parseIcs(
    readFileSync(
      new URL('../../lib/fixtures/uit-portal-2026.ics', import.meta.url),
      'utf8',
    ),
    'campus-fixture',
  );
  const raw = parsed.map((p) => ({ ...p.event, kind: 'teaching' as const }));
  const expanded = expandLocalCalendar(raw, '2026-11-01', '2026-12-31');
  assert.ok(expanded.items.length > 0);
  const items = expanded.items as CalendarEvent[];
  const result = campusTeaching(items, millis('2026-11-16T08:00'), zone);
  assert.equal(
    result.today.length,
    items.filter((e) => e.date === '2026-11-16').length,
  );
  assert.ok(result.next);
  assert.ok(result.next.end > millis('2026-11-16T08:00'));
});
test('campus selector respects alternating weeks, cancellations, moved room and clocks via existing expansion', () => {
  const text = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'BEGIN:VEVENT',
    'UID:campus-alternate',
    'DTSTART:20261116T073000',
    'DTEND:20261116T090000',
    'SUMMARY:Buổi học',
    'LOCATION:B4.10',
    'RRULE:FREQ=WEEKLY;INTERVAL=2;COUNT=4',
    'EXDATE:20261130T073000',
    'END:VEVENT',
    'BEGIN:VEVENT',
    'UID:campus-alternate',
    'RECURRENCE-ID:20261214T073000',
    'DTSTART:20261215T100000',
    'DTEND:20261215T110000',
    'LOCATION:B3.02',
    'SUMMARY:Đổi phòng',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  const raw = parseIcs(text, 'campus-alternate').map((p) => ({
    ...p.event,
    kind: 'teaching' as const,
  }));
  const items = expandLocalCalendar(raw, '2026-11-01', '2026-12-31')
    .items as CalendarEvent[];
  assert.equal(
    campusTeaching(items, millis('2026-11-16T08:00'), zone).next?.event
      .location,
    'B4.10',
  );
  assert.equal(
    campusTeaching(items, millis('2026-11-16T09:00'), zone).next?.event
      .location,
    'B3.02',
  );
  assert.equal(
    campusTeaching(items, millis('2026-11-23T08:00'), zone).today.length,
    0,
  );
  assert.equal(
    campusTeaching(items, millis('2026-11-30T08:00'), zone).today.length,
    0,
  );
  assert.equal(
    campusTeaching(items, millis('2026-12-15T10:30'), zone).next?.event.title,
    'Đổi phòng',
  );
  assert.equal(
    campusTeaching(items, millis('2027-01-01T08:00'), zone).next,
    undefined,
  );
});
test('verified location fixture aliases preserve exact IDs; sport hotspot has no invented floor', () => {
  // Small test projection of the supplied dataset; browser tests use actual GIS data.
  const rooms = [
    { id: 138, name: 'B4.10', belongsTo: 'B', floor: 4 },
    { id: 98, name: 'B3.02', belongsTo: 'B', floor: 3 },
    { id: 105, name: 'B9.02', belongsTo: 'B', floor: 9 },
    { id: 16, name: 'Hội Trường A', belongsTo: 'A', floor: 3 },
    { id: 379, name: 'Sân Bóng Rổ', belongsTo: 'EA' },
  ];
  for (const [code, path] of [
    ['B4.10', '/hotspot/B/138'],
    ['B3.02', '/hotspot/B/98'],
    ['B9.02', '/hotspot/B/105'],
    ['HTA', '/hotspot/A/16'],
    ['Sanbongro', '/hotspot/EA'],
  ] as const)
    assert.equal(resolveCampusLocation(code, rooms)?.path, path);
  assert.equal(resolveCampusLocation('UNKNOWN42', rooms), null);
});
