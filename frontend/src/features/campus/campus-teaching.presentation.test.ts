import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DateTime } from 'luxon';
import type { CalendarEvent } from '../../domain/calendar/calendar-event.types.ts';
import { parseIcs } from '../../domain/calendar/ics-calendar.ts';
import { expandLocalCalendar } from '../../domain/calendar/local-calendar.ts';
import rooms from '../../../../assets/campus/rooms.json' with { type: 'json' };
import { parseCampusRooms, campusRoom } from './campus-locations.ts';
import { campusTeaching } from './campus-academics.ts';
import {
  teachingPresentation,
  teachingAvailability,
  campusDueToday,
} from './campus-teaching.presentation.ts';
const zone = 'Asia/Ho_Chi_Minh';
const time = (date = '2026-11-21T09:00') =>
  DateTime.fromISO(date, { zone }).toMillis();
const event = (patch: Partial<CalendarEvent> = {}): CalendarEvent => ({
  id: 'class',
  title: 'IS207.R11 · Phát triển ứng dụng web',
  course: 'IS207.R11',
  date: '2026-11-21',
  start: '10:00',
  end: '11:00',
  location: 'B4.10',
  kind: 'teaching',
  category: 'class',
  timezone: zone,
  ...patch,
});
const state = (events: CalendarEvent[], now = time()) =>
  campusTeaching(events, now, zone);
const view = (value: CalendarEvent, now = time()) => {
  const data = state([value], now);
  return teachingPresentation(data.today[0] ?? data.next!, now, zone);
};
function ics(extra = '') {
  return {
    ...parseIcs(
      `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nUID:phase35\r\nDTSTART:20261116T100000\r\nDTEND:20261116T110000\r\nRRULE:FREQ=WEEKLY;INTERVAL=2;COUNT=3\r\nSUMMARY:Buổi học\r\nLOCATION:B4.10\r\n${extra}END:VEVENT\r\nEND:VCALENDAR`,
      'phase35',
    )[0]!.event,
    kind: 'teaching' as const,
  };
}
const expanded = (raw: ReturnType<typeof ics>) =>
  expandLocalCalendar([raw], '2026-11-01', '2026-12-31')
    .items as CalendarEvent[];
test('no imported schedule offers the existing ICS flow', () =>
  assert.equal(
    teachingAvailability(state([]), false).importHref,
    '/calendar?import=ics',
  ));
test('empty imported day and no future session has a truthful bounded empty state', () => {
  const x = teachingAvailability(state([]), true);
  assert.equal(x.importHref, null);
  assert.match(x.todayMessage!, /Không có buổi học hôm nay/);
  assert.match(x.upcomingMessage!, /62 ngày/);
});
test('empty today does not count tomorrow as a class today', () => {
  const e = event({ date: '2026-11-22' });
  assert.equal(state([e]).today.length, 0);
  assert.equal(view(e).dateLabel, 'Ngày mai · 22/11');
  assert.equal(view(e).status, 'Buổi học sắp tới');
});
test('a class several days away has a prominent weekday and absolute date', () => {
  const e = event({ date: '2026-11-23' });
  assert.equal(state([e]).today.length, 0);
  assert.match(view(e).dateLabel, /Thứ Hai · 23\/11/);
  assert.equal(view(e).state, 'future');
});
test('active class is identified only inside its actual interval', () => {
  assert.equal(view(event({ start: '08:00' })).status, 'Đang học');
  assert.equal(
    state([event({ start: '08:00', end: '09:00' })]).active.length,
    0,
  );
});
test('next class later today uses today-specific wording', () => {
  assert.equal(view(event()).status, 'Lớp tiếp theo hôm nay');
  assert.equal(view(event()).timeLabel, '10:00–11:00');
  assert.equal(view(event()).dateLabel, 'Hôm nay · 21/11');
});
test('finished classes remain counted today and report end of day', () => {
  const x = state([event({ start: '07:00', end: '08:00' })]);
  assert.equal(x.today.length, 1);
  assert.equal(x.remaining.length, 0);
  assert.equal(x.next, undefined);
  assert.match(teachingAvailability(x, true).todayMessage!, /đã kết thúc/);
});
test('overlapping active classes remain visible without erasing either session', () => {
  const x = state([
    event({ id: 'one', start: '08:00' }),
    event({ id: 'two', start: '08:30' }),
  ]);
  assert.equal(x.active.length, 2);
  assert.equal(x.today.length, 2);
});
test('cancelled ICS occurrence is not shown as the upcoming class', () => {
  const events = expanded(ics('EXDATE:20261130T100000\r\n'));
  assert.equal(state(events, time('2026-11-30T09:00')).today.length, 0);
  assert.equal(
    state(events, time('2026-11-30T09:00')).next?.event.date,
    '2026-12-14',
  );
});
test('modified ICS occurrence keeps its changed room and title', () => {
  const raw = ics();
  const e = expanded(raw)[0]!;
  raw.ics!.overrides = {
    [e.recurrenceKey!]: { title: 'Buổi đã sửa', location: 'A101' },
  };
  const result = state(expanded(raw), time('2026-11-16T09:00'));
  assert.equal(result.next?.event.location, 'A101');
  assert.equal(result.next?.event.title, 'Buổi đã sửa');
});
test('alternating-week ICS uses the authoritative recurrence expansion', () => {
  const events = expanded(ics());
  assert.equal(state(events, time('2026-11-23T09:00')).today.length, 0);
  assert.equal(
    state(events, time('2026-11-23T09:00')).next?.event.date,
    '2026-11-30',
  );
});
test('overnight sessions and recurrence crossing month boundaries keep actual dates', () => {
  const x = state(
    [
      event({
        date: '2026-11-20',
        start: '23:30',
        end: '01:00',
        endDate: '2026-11-21',
      }),
    ],
    time('2026-11-21T00:30'),
  );
  assert.equal(x.today.length, 1);
  assert.equal(x.active.length, 1);
  assert.match(
    teachingPresentation(x.next!, time('2026-11-21T00:30'), zone).timeLabel,
    /kết thúc 21\/11/,
  );
  const events = expanded(ics());
  assert.equal(
    state(events, time('2026-12-01T09:00')).next?.event.date,
    '2026-12-14',
  );
});
test('class without room has no fabricated location', () =>
  assert.equal(view(event({ location: '' })).location, null));
test('recognized GIS room retains exact ID and presentation location', () => {
  assert.equal(
    campusRoom(view(event()).location!, parseCampusRooms(rooms))?.id,
    138,
  );
});
test('tentative registration plans never become actual expanded sessions', () => {
  const data = expandLocalCalendar([], '2026-11-21', '2026-11-30', [
    {
      id: 'draft',
      selectedCodes: ['IS207.R11'],
      confirmed: false,
      status: 'draft',
      createdAt: '2026-11-21T00:00:00Z',
      updatedAt: '2026-11-21T00:00:00Z',
    },
  ]);
  assert.equal(state(data.items as CalendarEvent[]).today.length, 0);
  assert.equal(state(data.items as CalendarEvent[]).next, undefined);
});
test('profile-zone date/time display is accurate and class code is not duplicated', () => {
  const x = view(event({ timezone: 'UTC', start: '03:00', end: '04:00' }));
  assert.equal(x.timeLabel, '10:00–11:00');
  assert.equal(x.code, 'IS207.R11');
  assert.equal(x.title, 'Phát triển ứng dụng web');
  assert.equal(
    view(event({ endUnknown: true, start: '08:00' })).status,
    'Buổi học hôm nay',
  );
});
test('today deadline count excludes future and completed deadlines', () => {
  const tomorrow = event({ kind: 'deadline', date: '2026-11-22' }),
    today = event({ kind: 'deadline' });
  assert.equal(campusDueToday([tomorrow], time(), zone), 0);
  assert.equal(
    campusDueToday(
      [today, tomorrow, { ...today, completedAt: '2026-11-21T01:00:00Z' }],
      time(),
      zone,
    ),
    1,
  );
});
