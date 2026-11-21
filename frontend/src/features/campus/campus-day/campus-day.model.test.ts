import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DateTime } from 'luxon';
import sourceRooms from '../../../../../assets/campus/rooms.json' with { type: 'json' };
import { parseCampusRooms } from '../campus-locations.ts';
import { campusDay } from './campus-day.model.ts';
import type { CalendarEvent } from '../../../domain/calendar/calendar-event.types.ts';
import { parseIcs } from '../../../domain/calendar/ics-calendar.ts';
import { expandLocalCalendar } from '../../../domain/calendar/local-calendar.ts';
const rooms = parseCampusRooms(sourceRooms),
  zone = 'Asia/Ho_Chi_Minh',
  date = '2026-11-16';
const now = (clock: string) =>
  DateTime.fromISO(`${date}T${clock}`, { zone }).toMillis();
const event = (
  id: string,
  start = '07:30',
  end = '09:00',
  location = 'B4.10',
): CalendarEvent => ({
  id,
  title: id,
  date,
  start,
  end,
  location,
  category: 'class',
  kind: 'teaching',
  timezone: zone,
});

test('empty day has no fabricated current/next class or location', () => {
  const value = campusDay([], date, zone, now('08:00'), rooms);
  assert.equal(value.next, undefined);
  assert.deepEqual(value.active, []);
  assert.deepEqual(value.journey, []);
});
test('real occurrences sort by time and identify active, next and end-of-day', () => {
  const data = [event('later', '09:30', '11:00', 'A101'), event('first')];
  const value = campusDay(data, date, zone, now('08:00'), rooms);
  assert.deepEqual(
    value.classes.map((r) => r.event.id),
    ['first', 'later'],
  );
  assert.equal(value.active[0]?.event.id, 'first');
  assert.equal(value.next?.event.id, 'later');
  const ended = campusDay(data, date, zone, now('18:00'), rooms);
  assert.equal(ended.active.length, 0);
  assert.equal(ended.next, undefined);
});
test('overlapping classes remain separate and do not suggest a timed travel segment', () => {
  const value = campusDay(
    [event('one'), event('two', '08:30', '10:00', 'A101')],
    date,
    zone,
    now('08:45'),
    rooms,
  );
  assert.equal(value.active.length, 2);
  assert.deepEqual(value.rows[0]?.overlaps, ['two']);
  assert.equal(value.journey[1]?.canRouteFromPrevious, false);
});
test('unknown, off-campus and absent room text remain unchanged without false GIS actions', () => {
  for (const location of ['', 'B99.99', 'Online', 'Cơ sở ngoài campus']) {
    const value = campusDay(
      [event('one', '07:30', '09:00', location)],
      date,
      zone,
      now('08:00'),
      rooms,
    );
    assert.equal(value.rows[0]?.room, null);
    assert.equal(value.rows[0]?.event.location, location);
    assert.equal(value.journey.length, 0);
  }
  assert.equal(
    campusDay(
      [event('hall', '07:30', '09:00', 'HTA')],
      date,
      zone,
      now('08:00'),
      rooms,
    ).rows[0]?.room?.id,
    16,
  );
});
test('consecutive same-room sessions share a destination without losing meaningful sessions', () => {
  const value = campusDay(
    [
      event('one'),
      event('two', '09:30', '10:00'),
      event('three', '13:00', '15:00', 'A101'),
    ],
    date,
    zone,
    now('08:00'),
    rooms,
  );
  assert.equal(value.rows.length, 3);
  assert.equal(value.journey.length, 2);
  assert.equal(value.journey[0]?.sessions.length, 2);
  assert.equal(value.journey[1]?.canRouteFromPrevious, true);
});
test('deadlines and all-day activities remain visible without adding timed physical visits', () => {
  const deadline = { ...event('deadline'), kind: 'deadline' as const };
  const allDay = {
    ...event('all-day', '00:00', '00:00'),
    allDay: true,
    endDate: '2026-11-17',
    kind: 'personal' as const,
  };
  const value = campusDay([deadline, allDay], date, zone, now('08:00'), rooms);
  assert.equal(value.rows.length, 2);
  assert.equal(value.journey.length, 0);
  assert.equal(value.classes.length, 0);
});
test('ICS uses established alternating recurrence, EXDATE cancellation and modified occurrences', () => {
  const text =
    'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nUID:campus-phase3\r\nDTSTART:20261116T073000\r\nDTEND:20261116T090000\r\nRRULE:FREQ=WEEKLY;INTERVAL=2;COUNT=4\r\nEXDATE:20261130T073000\r\nSUMMARY:Lớp kiểm thử\r\nLOCATION:B4.10\r\nEND:VEVENT\r\nEND:VCALENDAR';
  const raw = {
    ...parseIcs(text, 'phase3')[0]!.event,
    kind: 'teaching' as const,
    category: 'class' as const,
  };
  const read = (day: string) =>
    campusDay(
      expandLocalCalendar([raw], day, day).items as CalendarEvent[],
      day,
      zone,
      now('08:00'),
      rooms,
    );
  assert.equal(read(date).classes.length, 1);
  assert.equal(read('2026-11-23').classes.length, 0);
  assert.equal(read('2026-11-30').classes.length, 0);
  const occurrence = expandLocalCalendar([raw], date, date).items[0]!;
  raw.ics!.overrides = {
    [occurrence.recurrenceKey!]: { location: 'A101', title: 'Buổi đã sửa' },
  };
  assert.equal(read(date).rows[0]?.event.title, 'Buổi đã sửa');
  assert.equal(read(date).rows[0]?.room?.name, 'A101');
});
test('timezone and overnight ranges use actual instants rather than the calendar view week', () => {
  const e = {
    ...event('utc', '23:30', '01:00'),
    date: '2026-11-15',
    endDate: date,
    timezone: 'UTC',
  };
  assert.equal(campusDay([e], date, zone, now('08:00'), rooms).rows.length, 1);
  assert.equal(
    campusDay([event('other-date')], '2026-11-17', zone, now('08:00'), rooms)
      .rows.length,
    0,
  );
});
test('tentative registration plans do not materialize as actual calendar sessions', () => {
  const plans = [
    { id: 'draft', title: 'Chưa xác nhận', selectedCodes: ['IS216.R11'] },
  ];
  const expanded = expandLocalCalendar(
    [],
    date,
    date,
    plans as Parameters<typeof expandLocalCalendar>[3],
  );
  assert.deepEqual(
    campusDay(
      expanded.items as CalendarEvent[],
      date,
      zone,
      now('08:00'),
      rooms,
    ).rows,
    [],
  );
});
