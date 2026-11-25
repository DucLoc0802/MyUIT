import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ACADEMIC_PERIODS, inferPeriods } from './academic-periods.ts';
import {
  semesterPatterns,
  clusterPatterns,
  semesterConflictIds,
  referenceClock,
  type SemesterEvent,
} from './semester-timetable.ts';
import type { PlannerSection } from '../registration-plans/registration-planner.ts';
const section = (
  code: string,
  changes: Partial<PlannerSection> = {},
): PlannerSection => ({
  code,
  courseCode: code,
  name: 'Synthetic semester course',
  format: 'LT',
  theoryCode: '',
  lecturer: '',
  credits: '3',
  semester: '1',
  academicYear: '2026',
  startDate: '2026-09-07',
  endDate: '2026-12-26',
  weekInterval: 1,
  scheduleStatus: 'fixed',
  meetings: [
    {
      weekday: 1,
      periods: [1, 2, 3],
      start: '07:30',
      end: '09:45',
      location: 'A1',
    },
  ],
  issues: [],
  ...changes,
});
const event = (
  id: string,
  code: string,
  date: string,
  start = '07:30',
  end = '09:45',
): SemesterEvent => ({
  id,
  code,
  date,
  start,
  end,
  location: 'A1',
  title: 'Synthetic',
  category: 'class',
  meetingIndex: 0,
});
test('ten reusable period references infer only exact clock boundaries and preserve imported clocks', () => {
  assert.equal(ACADEMIC_PERIODS.length, 10);
  assert.deepEqual(inferPeriods('07:30', '09:55'), [1, 2, 3]);
  assert.deepEqual(inferPeriods('09:00', '10:00'), []);
  assert.deepEqual(inferPeriods('10:45', '13:45'), []);
  const row = section('A', {
    meetings: [
      {
        weekday: 2,
        periods: [4, 5],
        start: '09:55',
        end: '11:25',
        location: 'A1',
      },
    ],
  });
  const pattern = semesterPatterns(
    [row],
    [event('a', 'A', '2026-09-08', '09:55', '11:25')],
  )[0]!;
  assert.equal(referenceClock(pattern.periods), '10:05–11:40');
  assert.equal(pattern.start, '09:55');
  assert.equal(pattern.events[0]?.end, '11:25');
});
test('all semester meetings retain exact alternating dates and separate meeting indexes', () => {
  const row = section('A', {
    weekInterval: 2,
    meetings: [
      ...section('A').meetings,
      {
        weekday: 4,
        periods: [6, 7],
        start: '13:00',
        end: '14:30',
        location: 'LAB',
      },
    ],
  });
  const events = [
    event('a', 'A', '2026-09-07'),
    event('b', 'A', '2026-09-21'),
    {
      ...event('c', 'A', '2026-09-10', '13:00', '14:30'),
      meetingIndex: 1,
      location: 'LAB',
    },
  ];
  const patterns = semesterPatterns([row], events);
  assert.equal(patterns.length, 2);
  assert.deepEqual(
    patterns[0]?.events.map((e) => e.date),
    ['2026-09-07', '2026-09-21'],
  );
  assert.equal(patterns[1]?.events[0]?.id, 'c');
  assert.equal(clusterPatterns(patterns)[0]?.last, 3);
});
test('shared template slots with disjoint dates or alternating weeks are grouped without false conflicts', () => {
  const events = [
    event('a', 'A', '2026-09-07'),
    event('b', 'B', '2026-09-14'),
    event('c', 'C', '2026-12-07'),
  ];
  const patterns = semesterPatterns(
    ['A', 'B', 'C'].map((code) => section(code)),
    events,
  );
  assert.equal(clusterPatterns(patterns)[0]?.patterns.length, 3);
  assert.deepEqual(semesterConflictIds(events), []);
  assert.deepEqual(
    semesterConflictIds([...events, event('d', 'D', '2026-09-07')]).sort(),
    ['a', 'd'],
  );
});
test('actual instants detect cross-timezone overlaps and treat touching endpoints as non-conflicting', () => {
  const a = {
    ...event('a', 'A', '2026-09-07'),
    startsAt: '2026-09-06T23:30:00Z',
    endsAt: '2026-09-07T00:30:00Z',
  };
  const b = {
    ...event('b', 'B', '2026-09-06'),
    startsAt: '2026-09-07T00:00:00Z',
    endsAt: '2026-09-07T01:00:00Z',
  };
  assert.deepEqual(semesterConflictIds([a, b]).sort(), ['a', 'b']);
  assert.deepEqual(semesterConflictIds([a, { ...b, startsAt: a.endsAt }]), []);
});
test('Sunday, period eleven, nonconsecutive periods and manual custom hours remain inspectable outside grid', () => {
  const rows = [
    section('SUN', {
      meetings: [{ ...section('A').meetings[0]!, weekday: 7 }],
    }),
    section('LATE', {
      meetings: [{ ...section('A').meetings[0]!, periods: [10, 11] }],
    }),
    section('SPLIT', {
      meetings: [{ ...section('A').meetings[0]!, periods: [1, 3] }],
    }),
    section('CUSTOM', { format: 'manual' }),
  ];
  const patterns = semesterPatterns(rows, [
    event('CUSTOM', 'CUSTOM', '2026-09-07', '09:00', '10:00'),
  ]);
  assert.equal(patterns.length, 4);
  assert.ok(patterns.every((p) => p.exception));
  assert.equal(clusterPatterns(patterns).length, 0);
});
test('HT2 and review rows never fabricate fixed patterns', () => {
  assert.deepEqual(
    semesterPatterns(
      [
        section('HT2', { scheduleStatus: 'lecturer_arranged' }),
        section('CHECK', { scheduleStatus: 'needs_review' }),
      ],
      [],
    ),
    [],
  );
});
