import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { dateOnly, stats, todayIn } from '../src/common/dates';
import {
  expand,
  overlaps,
  ScheduledEvent,
} from '../src/calendar/calendar.rules';
const fixtures = JSON.parse(
  readFileSync(resolve('../contracts/fixtures/streaks.json'), 'utf8'),
) as {
  name: string;
  start: string;
  end: string;
  today: string;
  checked: string[];
  expected: {
    currentStreak: number;
    totalStudyDays: number;
    remainingDays: number;
  };
}[];
for (const fixture of fixtures)
  test(`shared streak fixture: ${fixture.name}`, () => {
    const result = stats(
      fixture.checked.map((date) => ({
        date: dateOnly(date),
        checkedIn: true,
      })),
      dateOnly(fixture.start),
      dateOnly(fixture.end),
      fixture.today,
    );
    assert.deepEqual(result, { asOfDate: fixture.today, ...fixture.expected });
  });
test('server streak uses calendar dates and preserves yesterday, excludes out-of-period dates', () => {
  const dates = ['2025-12-30', '2025-12-31', '2026-01-01'];
  const entries = dates.map((date) => ({
    date: dateOnly(date),
    checkedIn: true,
  }));
  assert.equal(
    stats(entries, dateOnly('2025-12-31'), dateOnly('2026-02-01'), '2026-01-02')
      .currentStreak,
    2,
  );
  assert.equal(
    stats(entries, dateOnly('2025-12-31'), dateOnly('2026-02-01'), '2026-01-03')
      .currentStreak,
    0,
  );
  assert.match(todayIn('Asia/Ho_Chi_Minh'), /^\d{4}-\d{2}-\d{2}$/);
  assert.throws(() => dateOnly('2026-02-30'));
  assert.throws(() => dateOnly('2026-01-01T00:00:00Z'));
});
const event: ScheduledEvent = {
  id: 'series',
  title: 'Personal class',
  date: dateOnly('2026-10-05'),
  start: '09:00',
  end: '10:00',
  timezone: 'Asia/Ho_Chi_Minh',
  category: 'class',
  location: 'Room',
  description: '',
  weekdays: [1, 3],
  recurrenceEnd: dateOnly('2026-10-14'),
  exceptions: [],
};
test('bounded weekly expansion includes end dates, cancellation and one-occurrence modification', () => {
  const result = expand(
    {
      ...event,
      exceptions: [
        {
          date: dateOnly('2026-10-07'),
          cancelled: true,
          title: null,
          start: null,
          end: null,
          location: null,
        },
        {
          date: dateOnly('2026-10-12'),
          cancelled: false,
          title: 'Moved',
          start: '11:00',
          end: '12:00',
          location: 'Elsewhere',
        },
      ],
    },
    '2026-10-01',
    '2026-10-31',
  );
  assert.deepEqual(
    result.map((e) => e.date),
    ['2026-10-05', '2026-10-12', '2026-10-14'],
  );
  assert.equal(result[1]?.title, 'Moved');
  assert.equal(result[1]?.startsAt, '2026-10-12T04:00:00.000Z');
  assert.equal(result[2]?.title, 'Personal class');
});
test('overlap uses half-open instants and supports different timezones', () => {
  assert.equal(
    overlaps(
      { startsAt: '2026-10-17T08:00:00Z', endsAt: '2026-10-17T09:00:00Z' },
      { startsAt: '2026-10-17T09:00:00Z', endsAt: '2026-10-17T10:00:00Z' },
    ),
    false,
  );
  assert.equal(
    overlaps(
      { startsAt: '2026-10-17T08:00:00Z', endsAt: '2026-10-17T09:00:00Z' },
      {
        startsAt: '2026-10-17T15:30:00+07:00',
        endsAt: '2026-10-17T16:30:00+07:00',
      },
    ),
    true,
  );
});
test('one-time events never expand to extra dates', () => {
  const one = { ...event, weekdays: [], recurrenceEnd: null };
  assert.equal(expand(one, '2026-10-01', '2026-10-31').length, 1);
  assert.equal(expand(one, '2026-10-06', '2026-10-31').length, 0);
});
