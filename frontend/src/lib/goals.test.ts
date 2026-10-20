import test from 'node:test';
import assert from 'node:assert/strict';
import {
  type Goal,
  statistics,
  setEntry,
  dayState,
  localDate,
  shiftDate,
  validateGoal,
  goalSummary,
  transitionDemoGoal,
  completionDate,
  ratingBand,
  dayPresentation,
} from './goals.ts';

test('daily presentation maps real ratings and keeps unrated attendance separate', () => {
  for (const [rating, band] of [
    [1, 'low'],
    [3, 'low'],
    [4, 'medium'],
    [7, 'medium'],
    [8, 'high'],
    [10, 'high'],
  ] as const) {
    const value = setEntry(
      goal(['2026-10-17']),
      '2026-10-17',
      { rating },
      '2026-10-17',
    );
    assert.equal(ratingBand(rating), band);
    assert.equal(
      dayPresentation(value, '2026-10-17', '2026-10-17').className,
      `studied rating-${band}`,
    );
    assert.match(
      dayPresentation(value, '2026-10-17', '2026-10-17').label,
      new RegExp(`${rating}/10`),
    );
    assert.equal(statistics(value, '2026-10-17').streak, 1);
  }
  let value = goal(['2026-10-17']);
  assert.equal(
    dayPresentation(value, '2026-10-17', '2026-10-17').className,
    'studied rating-unrated',
  );
  value = setEntry(
    value,
    '2026-10-17',
    { rating: 3, note: 'Preserved note' },
    '2026-10-17',
  );
  value = setEntry(value, '2026-10-17', { rating: 8 }, '2026-10-17');
  assert.equal(value.entries.length, 1);
  assert.equal(
    dayPresentation(value, '2026-10-17', '2026-10-17').className,
    'studied rating-high',
  );
  value = setEntry(value, '2026-10-17', { checkedIn: false }, '2026-10-17');
  assert.equal(
    dayPresentation(value, '2026-10-17', '2026-10-17').className,
    'today',
  );
  assert.equal(value.entries[0]?.note, 'Preserved note');
  assert.equal(value.entries[0]?.rating, 8);
  assert.equal(
    dayPresentation(value, '2026-10-16', '2026-10-17').className,
    'missed',
  );
  assert.equal(
    dayPresentation(value, '2026-10-18', '2026-10-17').className,
    'unavailable',
  );
  assert.equal(
    dayPresentation(
      { ...value, startDate: '2026-10-17' },
      '2026-10-16',
      '2026-10-17',
    ).className,
    'unavailable',
  );
});

test('calendar presentation respects local midnight and completion boundary', () => {
  const value = goal([], {
    completedAt: '2026-10-16T18:30:00Z',
    status: 'completed',
  });
  const instant = new Date('2026-10-17T18:30:00Z');
  const today = localDate(instant, 'Asia/Ho_Chi_Minh');
  assert.equal(today, '2026-10-18');
  assert.equal(
    dayPresentation(value, '2026-10-17', today, 'Asia/Ho_Chi_Minh').state,
    'missed',
  );
  assert.equal(
    dayPresentation(value, '2026-10-17', today, 'UTC').state,
    'unavailable',
  );
  assert.equal(dayPresentation(value, today, today).state, 'unavailable');
  assert.equal(dayPresentation(goal(), today, today).state, 'today');
});
function goal(dates: string[] = [], overrides: Partial<Goal> = {}): Goal {
  return {
    id: 'test',
    title: 'Learn Java',
    description: '',
    startDate: '2025-01-01',
    endDate: '2027-12-31',
    status: 'active',
    reminder: false,
    color: 'blue',
    entries: dates.map((date) => ({
      date,
      checkedIn: true,
      note: '',
      rating: null,
    })),
    ...overrides,
  };
}
test('manual demo completion preserves plan/history, freezes the study snapshot and reopens without reminders', () => {
  const original = goal(['2026-10-16', '2026-10-17'], { reminder: true });
  original.entries[0]!.note = 'Keep journal';
  original.entries[0]!.rating = 8;
  const done = transitionDemoGoal(
    original,
    'completed',
    new Date('2026-10-17T12:00:00Z'),
  );
  assert.equal(done.endDate, original.endDate);
  assert.deepEqual(done.entries, original.entries);
  assert.equal(done.reminder, false);
  assert.equal(completionDate(done), '2026-10-17');
  assert.equal(goalSummary(done, '2026-11-02', 'demo').streak, 2);
  assert.equal(dayState(done, '2026-10-18', '2026-11-02'), 'unavailable');
  assert.equal(dayState(done, '2026-10-16', '2026-11-02'), 'studied');
  assert.equal(
    transitionDemoGoal(done, 'completed', new Date('2026-11-01')).completedAt,
    done.completedAt,
  );
  assert.throws(() =>
    setEntry(done, '2026-10-17', { checkedIn: true }, '2026-10-17'),
  );
  const reopened = transitionDemoGoal(done, 'active');
  assert.equal(reopened.completedAt, null);
  assert.equal(reopened.reminder, false);
  assert.deepEqual(reopened.entries, original.entries);
  assert.ok(
    setEntry(reopened, '2026-10-17', { checkedIn: true }, '2026-10-17'),
  );
  assert.equal(
    completionDate({ ...done, completedAt: '2026-10-17T20:00:00Z' }),
    '2026-10-18',
  );
  assert.equal(
    completionDate(
      { ...done, completedAt: '2026-10-17T20:00:00Z' },
      'America/New_York',
    ),
    '2026-10-17',
  );
});
test('live presentation uses authoritative server summaries even when entries differ', () => {
  const g = goal([], {
    statistics: {
      asOfDate: '2026-10-17',
      currentStreak: 12,
      totalStudyDays: 31,
      remainingDays: 9,
    },
  });
  assert.deepEqual(goalSummary(g, '2026-10-17', 'api'), {
    streak: 12,
    total: 31,
    remaining: 9,
  });
  assert.deepEqual(goalSummary(goal(['2026-10-17']), '2026-10-17', 'api'), {
    streak: '—',
    total: '—',
    remaining: '—',
  });
  assert.equal(
    goalSummary(goal(['2026-10-17']), '2026-10-17', 'demo').streak,
    1,
  );
});
test('streak preserves yesterday while today is incomplete', () => {
  assert.equal(
    statistics(goal(['2026-10-14', '2026-10-15', '2026-10-16']), '2026-10-17')
      .streak,
    3,
  );
});
test('a missed complete day breaks a streak and a new check-in starts at one', () => {
  assert.equal(
    statistics(goal(['2026-10-14', '2026-10-15']), '2026-10-17').streak,
    0,
  );
  assert.equal(
    statistics(goal(['2026-10-14', '2026-10-15', '2026-10-17']), '2026-10-17')
      .streak,
    1,
  );
});
test('consecutive days span month and year boundaries', () => {
  assert.equal(
    statistics(goal(['2025-12-30', '2025-12-31', '2026-01-01']), '2026-01-01')
      .streak,
    3,
  );
  assert.equal(
    statistics(goal(['2026-02-28', '2026-03-01']), '2026-03-01').streak,
    2,
  );
});
test('backdated check-in closes a gap and removal recalculates', () => {
  let value = goal(['2026-10-14', '2026-10-16', '2026-10-17']);
  value = setEntry(value, '2026-10-15', { checkedIn: true }, '2026-10-17');
  assert.equal(statistics(value, '2026-10-17').streak, 4);
  value = setEntry(value, '2026-10-16', { checkedIn: false }, '2026-10-17');
  assert.equal(statistics(value, '2026-10-17').streak, 1);
});
test('check-in is idempotent and independent of journal content', () => {
  let value = goal();
  value = setEntry(
    value,
    '2026-10-17',
    { note: 'Learned dependency injection', rating: 8 },
    '2026-10-17',
  );
  assert.equal(statistics(value, '2026-10-17').total, 0);
  value = setEntry(value, '2026-10-17', { checkedIn: true }, '2026-10-17');
  value = setEntry(value, '2026-10-17', { checkedIn: true }, '2026-10-17');
  assert.equal(value.entries.length, 1);
  value = setEntry(value, '2026-10-17', { checkedIn: false }, '2026-10-17');
  assert.equal(value.entries[0]?.note, 'Learned dependency injection');
  assert.equal(value.entries[0]?.rating, 8);
});
test('goal boundaries and future check-ins are excluded from calculations', () => {
  const value = goal(
    ['2026-10-14', '2026-10-15', '2026-10-16', '2026-10-17', '2026-10-18'],
    { startDate: '2026-10-15', endDate: '2026-10-17' },
  );
  assert.deepEqual(statistics(value, '2026-10-17'), {
    streak: 3,
    total: 3,
    remaining: 1,
  });
  assert.equal(statistics(value, '2026-10-20').streak, 0);
  assert.equal(statistics(value, '2026-10-20').remaining, 0);
  assert.equal(
    statistics(
      goal([], { startDate: '2026-10-20', endDate: '2026-10-22' }),
      '2026-10-17',
    ).remaining,
    3,
  );
});
test('today is neutral; missed, future and out-of-range days have separate states', () => {
  const value = goal(['2026-10-16'], {
    startDate: '2026-10-14',
    endDate: '2026-10-18',
  });
  assert.equal(dayState(value, '2026-10-17', '2026-10-17'), 'today');
  assert.equal(dayState(value, '2026-10-15', '2026-10-17'), 'missed');
  assert.equal(dayState(value, '2026-10-16', '2026-10-17'), 'studied');
  assert.equal(dayState(value, '2026-10-18', '2026-10-17'), 'unavailable');
  assert.equal(dayState(value, '2026-10-13', '2026-10-17'), 'unavailable');
});
test('future, outside-period and completed-goal mutations are rejected', () => {
  assert.throws(() =>
    setEntry(goal(), '2026-10-18', { checkedIn: true }, '2026-10-17'),
  );
  assert.throws(() =>
    setEntry(
      goal([], { startDate: '2026-10-17' }),
      '2026-10-16',
      { note: 'test' },
      '2026-10-17',
    ),
  );
  assert.throws(() =>
    setEntry(
      goal([], { status: 'completed' }),
      '2026-10-17',
      { checkedIn: true },
      '2026-10-17',
    ),
  );
  assert.throws(() =>
    setEntry(goal(), '2026-10-17', { rating: 11 }, '2026-10-17'),
  );
  assert.throws(() =>
    setEntry(goal(), '2026-10-17', { rating: 2.5 }, '2026-10-17'),
  );
});
test('dates use the configured timezone rather than the machine timezone', () => {
  assert.equal(localDate(new Date('2026-10-16T18:30:00Z')), '2026-10-17');
  assert.equal(
    localDate(new Date('2026-10-16T18:30:00Z'), 'UTC'),
    '2026-10-16',
  );
  assert.equal(shiftDate('2024-02-28', 1), '2024-02-29');
});
test('goal validation rejects blank titles, invalid dates and inverted periods', () => {
  assert.ok(validateGoal(goal([], { title: '  ' })));
  assert.ok(validateGoal(goal([], { startDate: '2026-02-30' })));
  assert.ok(
    validateGoal(goal([], { startDate: '2026-10-18', endDate: '2026-10-17' })),
  );
  assert.equal(
    validateGoal(goal([], { startDate: '2026-10-17', endDate: '2026-10-17' })),
    null,
  );
});
