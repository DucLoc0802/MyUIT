import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseIcs, expandIcs, suggestKind } from './ics-calendar.ts';
import { expandLocalCalendar } from './local-calendar.ts';
import { eventKind, urgency } from './calendar-model.ts';
import { inferPeriods } from '../timetable/academic-periods.ts';
const calendar = (body: string) =>
  `BEGIN:VCALENDAR\r\nVERSION:2.0\r\n${body.replace(/\n/g, '\r\n')}\r\nEND:VCALENDAR`;
const base = (
  extra = '',
  start = 'DTSTART:20261116T073000',
  end = 'DTEND:20261116T090000',
) =>
  `BEGIN:VEVENT\nUID:test-series\n${start}\n${end}\nSUMMARY:Buổi học thử\n${extra}\nEND:VEVENT`;
function read(body: string) {
  const result = parseIcs(calendar(body), 'source');
  assert.deepEqual(result[0]!.warnings, []);
  return result[0]!.event;
}
test('ICS ordinary, folded and escaped text, unknown semantic type, multiple events', () => {
  const event = read(
    base(
      'DESCRIPTION:<script>alert(1)</script>\\nGhi chú\\, riêng\nLOCATION:Phòng A',
      'DTSTART:20261116T073000',
      'DTEND:20261116T090000',
    ).replace('SUMMARY:Buổi học thử', 'SUMMARY:Buổi học\n thử'),
  );
  assert.equal(event.title, 'Buổi họcthử');
  assert.equal(event.description, '<script>alert(1)</script>\nGhi chú, riêng');
  assert.equal(
    parseIcs(
      calendar(base() + '\n' + base().replace('test-series', 'another')),
      'source',
    ).length,
    2,
  );
  assert.equal(suggestKind('Họp nhóm'), '');
  assert.equal(suggestKind('Học bù'), 'teaching');
});
test('ICS UTC, IANA TZID and floating times retain local dates and real instants', () => {
  for (const start of [
    'DTSTART:20261116T003000Z',
    'DTSTART;TZID=Asia/Ho_Chi_Minh:20261116T073000',
    'DTSTART:20261116T073000',
  ]) {
    const end = start.includes('Z')
      ? 'DTEND:20261116T020000Z'
      : start.replace('DTSTART', 'DTEND').replace('073000', '090000');
    const event = read(base('', start, end));
    const values = expandIcs(event, '2026-11-16', '2026-11-16');
    assert.equal(values[0]!.start, '07:30');
    assert.equal(values[0]!.date, '2026-11-16');
  }
});
test('ICS date-only and overnight events preserve exclusive end date', () => {
  const day = read(
    base('', 'DTSTART;VALUE=DATE:20261116', 'DTEND;VALUE=DATE:20261117'),
  );
  assert.equal(expandIcs(day, '2026-11-16', '2026-11-16')[0]!.allDay, true);
  const night = read(
    base('', 'DTSTART:20261116T233000', 'DTEND:20261117T013000'),
  );
  const value = expandIcs(night, '2026-11-17', '2026-11-17')[0]!;
  assert.equal(value.date, '2026-11-16');
  assert.equal(value.endDate, '2026-11-17');
});
test('ICS weekly and alternating weeks, EXDATE and RDATE', () => {
  const event = read(
    base(
      'RRULE:FREQ=WEEKLY;INTERVAL=2;COUNT=4\nEXDATE:20261130T073000\nRDATE:20261118T073000',
    ),
  );
  assert.deepEqual(
    expandIcs(event, '2026-11-01', '2026-12-31').map((e) => e.date),
    ['2026-11-16', '2026-11-18', '2026-12-14', '2026-12-28'],
  );
});
test('ICS moved instance, moved into range, cancellation and DURATION', () => {
  const event = read(
    base('RRULE:FREQ=WEEKLY;COUNT=2') +
      '\nBEGIN:VEVENT\nUID:test-series\nRECURRENCE-ID:20261123T073000\nDTSTART:20261124T100000\nDTEND:20261124T110000\nSUMMARY:Đổi buổi\nEND:VEVENT',
  );
  const values = expandIcs(event, '2026-11-01', '2026-11-30');
  assert.deepEqual(
    values.map((e) => e.date),
    ['2026-11-16', '2026-11-24'],
  );
  assert.equal(
    expandIcs(event, '2026-11-24', '2026-11-24')[0]!.title,
    'Đổi buổi',
  );
  assert.equal(
    expandIcs(read(base('STATUS:CANCELLED')), '2026-11-16', '2026-11-16')
      .length,
    0,
  );
  assert.equal(
    expandIcs(
      read(base('', 'DTSTART:20261116T073000', 'DURATION:PT1H')),
      '2026-11-16',
      '2026-11-16',
    )[0]!.end,
    '08:30',
  );
});
test('ICS malformed, unsupported timezone, recurrence bombs and unsupported constructs are bounded', () => {
  assert.throws(() => parseIcs('hello', 'source'));
  assert.throws(() => parseIcs('x'.repeat(1024 * 1024 + 1), 'source'));
  for (const extra of [
    'RRULE:FREQ=SECONDLY',
    'RRULE:FREQ=DAILY;COUNT=99999999',
    'RDATE;VALUE=PERIOD:20261118T073000/20261118T090000',
  ])
    assert.ok(parseIcs(calendar(base(extra)), 'source')[0]!.warnings.length);
  assert.ok(
    parseIcs(
      calendar(base('', 'DTSTART;TZID=Unsupported/Zone:20261116T073000')),
      'source',
    )[0]!.warnings.length,
  );
  const endless = read(base('RRULE:FREQ=WEEKLY'));
  assert.equal(expandIcs(endless, '2026-11-16', '2026-11-16').length, 1);
});
test('classification preserves legacy activities and distinguishes make-up teaching', () => {
  assert.equal(eventKind({ category: 'study' }), 'personal');
  assert.equal(eventKind({ category: 'class' }), 'teaching');
  for (const kind of ['teaching', 'exam', 'deadline', 'personal'] as const)
    assert.equal(eventKind({ kind }), kind);
});
test('shared conflict engine compares actual ICS occurrences and excludes deadline markers', () => {
  const event = read(
    base('RRULE:FREQ=WEEKLY;INTERVAL=2;COUNT=2\nEXDATE:20261130T073000'),
  );
  const exam = {
    id: 'exam',
    title: 'Thi thử',
    date: '2026-11-16',
    start: '08:00',
    end: '09:30',
    location: '',
    category: 'personal' as const,
    kind: 'exam' as const,
  };
  assert.equal(
    expandLocalCalendar([event, exam], '2026-11-16', '2026-11-16').conflicts
      .length,
    1,
  );
  assert.equal(
    expandLocalCalendar(
      [event, { ...exam, date: '2026-11-23' }],
      '2026-11-23',
      '2026-11-23',
    ).conflicts.length,
    0,
  );
  assert.equal(
    expandLocalCalendar(
      [event, { ...exam, kind: 'deadline' }],
      '2026-11-16',
      '2026-11-16',
    ).conflicts.length,
    0,
  );
});
test('deadline urgency at midnight, completion and rescheduling use configured timezone', () => {
  const event = {
    date: '2026-11-17',
    start: '00:00',
    timezone: 'Asia/Ho_Chi_Minh',
  };
  const now = Date.parse('2026-11-16T17:00:00Z');
  assert.equal(urgency(event, now - 1), 'Sắp đến hạn');
  assert.equal(urgency(event, now + 1), 'Quá hạn');
  assert.equal(
    urgency({ ...event, completedAt: new Date(now).toISOString() }, now + 1),
    'Đã hoàn thành',
  );
  assert.equal(urgency({ ...event, date: '2026-11-20' }, now), 'Bình thường');
});

test('ICS custom VTIMEZONE, seconds and cancelled recurrence exceptions preserve exact behavior', () => {
  const zone =
    'BEGIN:VTIMEZONE\nTZID:Synthetic/Local\nBEGIN:STANDARD\nDTSTART:19700101T000000\nTZOFFSETFROM:+0700\nTZOFFSETTO:+0700\nEND:STANDARD\nEND:VTIMEZONE';
  const event = read(
    zone +
      '\n' +
      base(
        '',
        'DTSTART;TZID=Synthetic/Local:20261116T073030',
        'DTEND;TZID=Synthetic/Local:20261116T090000',
      ),
  );
  const value = expandIcs(event, '2026-11-16', '2026-11-16')[0]!;
  assert.equal(value.start, '07:30:30');
  assert.deepEqual(inferPeriods(value.start, value.end), []);
  assert.equal(
    expandLocalCalendar([event], '2026-11-16', '2026-11-16').items[0]!.startsAt,
    '2026-11-16T00:30:30.000Z',
  );
  const cancelled = read(
    base('RRULE:FREQ=WEEKLY;COUNT=3') +
      '\nBEGIN:VEVENT\nUID:test-series\nRECURRENCE-ID:20261123T073000\nSTATUS:CANCELLED\nEND:VEVENT',
  );
  assert.deepEqual(
    expandIcs(cancelled, '2026-11-01', '2026-11-30').map((e) => e.date),
    ['2026-11-16', '2026-11-30'],
  );
  const method = parseIcs(calendar('METHOD:CANCEL\n' + base()), 'source')[0]!;
  assert.deepEqual(method.warnings, []);
  assert.equal(expandIcs(method.event, '2026-11-16', '2026-11-16').length, 0);
});
test('bounded expansion warns about one affected series without hiding unrelated legacy events', () => {
  const old = read(
    base(
      'RRULE:FREQ=DAILY',
      'DTSTART:19000101T073000',
      'DTEND:19000101T090000',
    ),
  );
  const legacy = {
    id: 'legacy',
    title: 'Giữ lịch cá nhân',
    date: '2026-11-18',
    start: '19:00',
    end: '20:00',
    category: 'personal' as const,
    location: '',
  };
  const result = expandLocalCalendar([old, legacy], '2026-11-18', '2026-11-18');
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0]!.id, legacy.id);
  assert.equal(result.warnings.length, 1);
});
