import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  COMPARISON_CRITERIA,
  comparePlans,
  compareValue,
  comfortScore,
  courseContributions,
  dailyPenalty,
  difficultyWeight,
  evaluatePlanWeek,
  finalScore,
  measurePlan,
  morningPenalty,
  recommendPlans,
  type PlanMetrics,
} from './plan-comparison.ts';
import type { PlannerSection } from './registration-planner.ts';
import type {
  LocalRegistrationPlan,
  LocalTimetableImport,
} from '../../local-db/types.ts';
function section(
  code: string,
  weekday = 1,
  start = '09:00',
  end = '09:45',
  credits = '3',
): PlannerSection {
  return {
    code,
    courseCode: code.split('.')[0]!,
    name: 'Synthetic course',
    format: 'LT',
    theoryCode: '',
    lecturer: '',
    credits,
    semester: '1',
    academicYear: '2026',
    startDate: '2026-11-16',
    endDate: '2026-11-29',
    weekInterval: 1,
    scheduleStatus: 'fixed',
    meetings: [{ weekday, start, end, location: '', periods: [3] }],
    issues: [],
  };
}
const catalog = (sections: PlannerSection[]): LocalTimetableImport => ({
  id: 'catalog',
  fileName: 'synthetic.xlsx',
  importedAt: '2026-11-18T00:00:00Z',
  sections,
});
const plan = (id: string, codes: string[]): LocalRegistrationPlan => ({
  id,
  title: id,
  selectedCodes: codes,
  importId: 'catalog',
  createdAt: '2026-11-18T00:00:00Z',
  updatedAt: '2026-11-18T00:00:00Z',
});
function measured(sections: PlannerSection[]): PlanMetrics {
  return measurePlan(
    plan(
      'A',
      sections.map((s) => s.code),
    ),
    [catalog(sections)],
  );
}
function alternatives() {
  const source = catalog([
    section('SYN001.R11', 1, '07:30', '09:00'),
    section('SYN002.R11', 1, '13:00', '13:45'),
    section('SYN001.R12', 1, '09:00', '09:45'),
    section('SYN002.R12', 2, '13:00', '13:45'),
  ]);
  return [
    measurePlan(plan('A', ['SYN001.R11', 'SYN002.R11']), [source]),
    measurePlan(plan('B', ['SYN001.R12', 'SYN002.R12']), [source]),
  ] as const;
}
test('six criteria have the requested directions, direct colors and relative final scores', () => {
  const base = measured([section('SYN001.R11')]);
  const a = {
    ...base,
    courses: 2,
    credits: 6,
    days: 2,
    twoCourseDays: 2,
    difficulty: 3,
    comfort: 8,
  };
  const b = {
    ...base,
    courses: 3,
    credits: 9,
    days: 3,
    twoCourseDays: 1,
    difficulty: 4,
    comfort: 7,
  };
  assert.deepEqual(
    COMPARISON_CRITERIA.map((c) => c.key),
    ['courses', 'credits', 'days', 'twoCourseDays', 'difficulty', 'comfort'],
  );
  const comparison = comparePlans(a, b);
  assert.ok(
    comparison.rows.every(
      (row) => row.states[0] === 'better' && row.states[1] === 'worse',
    ),
  );
  assert.deepEqual(comparison.redCounts, [0, 6]);
  assert.deepEqual(comparison.scores, [10, 5]);
  assert.equal(comparison.scoredWinner, 'A');
});
test('equal metrics stay neutral; every missing metric withholds both final scores without a red penalty', () => {
  const m = measured([section('SYN001.R11')]);
  assert.ok(comparePlans(m, m).rows.every((row) => row.states[0] === 'equal'));
  assert.deepEqual(comparePlans(m, m).scores, [10, 10]);
  for (const { key } of COMPARISON_CRITERIA) {
    const result = comparePlans({ ...m, [key]: null }, m);
    assert.deepEqual(result.rows.find((row) => row.key === key)!.states, [
      'unknown',
      'unknown',
    ]);
    assert.deepEqual(result.redCounts, [0, 0]);
    assert.deepEqual(result.scores, [null, null]);
  }
  assert.deepEqual(compareValue(Number.NaN, 2, 'lower'), [
    'unknown',
    'unknown',
  ]);
  assert.deepEqual(compareValue(2, Infinity, 'lower'), ['unknown', 'unknown']);
});
test('all seven red-count penalties match the exact requested table', () => {
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5, 6].map(finalScore),
    [10, 9.5, 8.5, 7, 6.5, 6, 5],
  );
  for (const invalid of [-1, 7, 1.5, NaN])
    assert.throws(() => finalScore(invalid));
});
test('existing academic catalog fills missing or conflicting section credits without inventing component totals', () => {
  const lt = section('IS207.R11', 1, '09:00', '09:45', '3'),
    th = section('IS207.R11.1', 2, '09:00', '09:45', '1');
  th.format = 'HT1';
  th.theoryCode = lt.code;
  const references = [{ code: 'IS207', credits: 4, creditValues: [4] }];
  const contributions = courseContributions([lt, th], [lt, th], references);
  assert.equal(contributions[0]!.credits, 4);
  assert.equal(contributions[0]!.source, 'course_catalog');
  assert.match(contributions[0]!.note, /3 \/ 1/);
  const m = measurePlan(
    plan('A', [lt.code, th.code]),
    [catalog([lt, th])],
    [],
    references,
  );
  assert.equal(m.courses, 1);
  assert.equal(m.credits, 4);
  assert.equal(m.difficulty, 2);
  assert.equal(
    courseContributions(
      [{ ...lt, credits: '' }],
      [{ ...lt, credits: '' }],
      references,
    )[0]!.credits,
    4,
  );
  assert.equal(courseContributions([lt], [lt], references)[0]!.credits, 3);
  assert.equal(
    courseContributions(
      [lt, th],
      [lt, th],
      [{ code: 'IS207', credits: 4, creditValues: [3, 4] }],
    )[0]!.credits,
    null,
  );
});
test('incomplete source schedules explain their exact class while retaining known weekly observations', () => {
  const lt = section('SYN001.R11'),
    th = section('SYN001.R11.1', 2);
  th.format = 'HT2';
  th.theoryCode = lt.code;
  th.scheduleStatus = 'lecturer_arranged';
  th.meetings = [];
  const m = measured([lt, th]);
  assert.equal(m.days, null);
  assert.equal(m.comfort, null);
  assert.equal(m.breakdown.daily.length, 1);
  assert.equal(m.scheduleIssues[0]!.code, th.code);
  assert.match(m.scheduleIssues[0]!.reason, /HT2/);
  assert.ok(m.issues.some((issue) => issue.includes(th.code)));
  assert.equal(comparePlans(m, m).scores[0], null);
});
test('empty plans and different evaluated weeks never receive a complete comparison score', () => {
  const m = measured([section('SYN001.R11')]);
  const empty = evaluatePlanWeek(
    measurePlan(plan('empty', []), [catalog([])]),
    '2026-11-16',
  );
  assert.deepEqual(comparePlans(empty, m).scores, [null, null]);
  const different = evaluatePlanWeek(m, '2026-11-23');
  const comparison = comparePlans(m, different);
  assert.deepEqual(comparison.scores, [null, null]);
  assert.deepEqual(comparison.rows.find((row) => row.key === 'days')!.states, [
    'unknown',
    'unknown',
  ]);
});
test('credit weights preserve known contributions and do not invent weights for 1, 5+, fractional or missing credits', () => {
  assert.deepEqual([2, 3, 4, 1, 5, 6, 0, 2.5, null].map(difficultyWeight), [
    1,
    1.75,
    2,
    null,
    null,
    null,
    null,
    null,
    null,
  ]);
  const m = measured(
    ['2', '3', '4', '1', '5', ''].map((credits, i) =>
      section(`SYN00${i + 1}.R11`, i + 1, '13:00', '13:45', credits),
    ),
  );
  assert.equal(m.courses, 6);
  assert.equal(m.credits, null);
  assert.equal(m.knownCredits, 15);
  assert.equal(m.rawDifficulty, 4.75);
  assert.equal(m.difficulty, null);
  const many = measured(
    Array.from({ length: 7 }, (_, i) =>
      section(`SYN00${i + 1}.R11`, i + 1, '13:00', '13:45', '4'),
    ),
  );
  assert.equal(many.rawDifficulty, 14);
  assert.equal(many.difficulty, 10);
});
test('LT/TH sections and multiple sessions count one course, one credit total and one morning course', () => {
  const lt = section('SYN001.R11'),
    th = section('SYN001.R11.1', 1, '10:00', '11:00');
  th.format = 'HT1';
  th.theoryCode = lt.code;
  lt.meetings.push({
    weekday: 2,
    start: '09:00',
    end: '09:45',
    location: '',
    periods: [3],
  });
  const m = measured([lt, th]);
  assert.equal(m.hardInvalid, false);
  assert.equal(m.courses, 1);
  assert.equal(m.credits, 3);
  assert.equal(m.difficulty, 1.75);
  assert.equal(m.days, 2);
  assert.equal(m.twoCourseDays, 0);
  assert.equal(m.breakdown.morningCourses, 1);
  assert.equal(m.comfort, 10);
});
test('source credits survive missing schedules; conflicting values and missing credits never silently become zero', () => {
  const lt = section('SYN001.R11'),
    th = section('SYN001.R11.1');
  th.format = 'HT2';
  th.theoryCode = lt.code;
  th.scheduleStatus = 'lecturer_arranged';
  th.meetings = [];
  const m = measured([lt, th]);
  assert.equal(m.credits, 3);
  assert.equal(m.difficulty, 1.75);
  assert.equal(m.days, null);
  assert.equal(m.comfort, null);
  assert.ok(m.missing);
  const conflict = courseContributions([lt, { ...th, credits: '2' }]);
  assert.equal(conflict[0]!.credits, null);
  assert.equal(conflict[0]!.source, 'conflict');
  assert.equal(courseContributions([{ ...lt, credits: '' }])[0]!.credits, null);
  const fallback = courseContributions([{ ...lt, credits: '' }], [lt]);
  assert.equal(fallback[0]!.credits, 3);
  assert.equal(fallback[0]!.source, 'catalog');
  assert.equal(courseContributions([{ ...lt, credits: '0' }])[0]!.credits, 0);
  assert.equal(courseContributions([{ ...lt, credits: '3,0' }])[0]!.credits, 3);
});
test('comfort morning and daily thresholds are exact, >6 is capped and final comfort is clamped', () => {
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5, 6, 7, 8].map(morningPenalty),
    [0, 0, 1, 2, 2.5, 3, 4, 4, 4],
  );
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(dailyPenalty), [0, 0, 1, 1.5, 2, 2]);
  assert.equal(comfortScore(4, 14, 1), 0);
  assert.equal(comfortScore(-1, 0, 0), 10);
});
test('multiple exactly-two-course weekdays are each counted once, not as semester dates', () => {
  const m = measured([
    section('SYN001.R11', 1, '07:30', '09:00'),
    section('SYN002.R11', 1, '10:00', '11:00'),
    section('SYN003.R11', 2, '13:00', '13:45'),
    section('SYN004.R11', 2, '15:00', '15:45'),
  ]);
  assert.equal(m.occurrences.length, 8);
  assert.equal(m.days, 2);
  assert.equal(m.twoCourseDays, 2);
  assert.equal(m.breakdown.morningPenalty, 1);
  assert.equal(m.breakdown.dailyPenalty, 2);
  assert.equal(m.comfort, 7);
});
test('six-day penalty requires every Monday through Saturday, with Sunday independent', () => {
  const sections = Array.from({ length: 7 }, (_, i) =>
    section(`SYN00${i + 1}.R11`, i + 1, '13:00', '13:45'),
  );
  const six = measured(sections.slice(0, 6));
  assert.equal(six.days, 6);
  assert.equal(six.breakdown.sixDayPenalty, 1);
  assert.equal(six.comfort, 9);
  assert.equal(measured(sections).breakdown.sixDayPenalty, 1);
  assert.equal(
    measured(sections.filter((s) => s.meetings[0]!.weekday !== 6)).breakdown
      .sixDayPenalty,
    0,
  );
});
test('actual alternating-week recurrence determines each common evaluated week without inventing overlaps', () => {
  const a = section('SYN001.R11'),
    b = section('SYN002.R11');
  a.weekInterval = 2;
  b.weekInterval = 2;
  b.startDate = '2026-11-23';
  const m = measured([a, b]);
  assert.equal(m.conflicts.length, 0);
  assert.equal(m.days, 1);
  assert.equal(m.twoCourseDays, 0);
  assert.equal(m.breakdown.morningCourses, 1);
  const next = evaluatePlanWeek(m, '2026-11-25');
  assert.equal(next.week, '2026-11-23');
  assert.equal(next.breakdown.morningCourses, 1);
  assert.equal(next.twoCourseDays, 0);
  const empty = evaluatePlanWeek(m, '2026-11-30');
  assert.equal(empty.days, 0);
  assert.equal(recommendPlans(empty, empty, 'days').winner, null);
});
test('morning means before noon and 07:30 preference counts only the first session of a teaching day', () => {
  const m = measured([
    section('SYN001.R11', 1, '07:00', '07:20'),
    section('SYN002.R11', 1, '07:30', '08:00'),
    section('SYN003.R11', 2, '12:00', '12:45'),
    section('SYN004.R11', 3, '11:59', '12:30'),
  ]);
  assert.equal(m.breakdown.morningCourses, 3);
  assert.equal(m.starts0730, 0);
  assert.equal(m.averageFirstStart, (420 + 720 + 719) / 3);
});
test('three preferences use lexicographic recommendations without reweighting final scores', () => {
  const [a, b] = alternatives(),
    before = comparePlans(a, b);
  assert.equal(recommendPlans(a, b, 'days').winner, 'A');
  assert.equal(recommendPlans(a, b, 'later').winner, 'B');
  assert.equal(recommendPlans(a, b, 'balanced').winner, 'A');
  assert.deepEqual(comparePlans(a, b), before);
  assert.deepEqual(before.scores, [9.5, 8.5]);
});
test('preference tie-breaks follow score/comfort, average actual first time, then difficulty', () => {
  const [a, b] = alternatives();
  const tied = {
    ...b,
    days: a.days,
    comfort: a.comfort,
    starts0730: a.starts0730,
    averageFirstStart: a.averageFirstStart,
  };
  assert.equal(recommendPlans(a, tied, 'days').winner, 'A');
  const later = {
    ...a,
    plan: b.plan,
    averageFirstStart: a.averageFirstStart! + 1,
  };
  assert.equal(recommendPlans(a, later, 'later').winner, 'B');
  const comfortable = { ...a, plan: b.plan, comfort: a.comfort! + 1 };
  assert.equal(
    recommendPlans(a, comfortable, 'balanced', {
      ...comparePlans(a, comfortable),
      scores: [9, 9],
    }).winner,
    'B',
  );
  const easier = { ...a, plan: b.plan, difficulty: a.difficulty! - 1 };
  assert.equal(
    recommendPlans(a, easier, 'balanced', {
      ...comparePlans(a, easier),
      scores: [9, 9],
    }).winner,
    'B',
  );
  assert.equal(
    recommendPlans(a, { ...a, plan: b.plan }, 'balanced').winner,
    null,
  );
});
test('confirmed collisions and invalid LT/TH cannot win a validity recommendation through a high score', () => {
  const [a, b] = alternatives();
  const collision = measured([section('SYN001.R11'), section('SYN002.R11')]);
  assert.ok(collision.conflicts.length);
  assert.equal(
    recommendPlans(collision, b, 'balanced', {
      ...comparePlans(collision, b),
      scores: [10, 5],
    }).winner,
    'B',
  );
  assert.equal(
    recommendPlans(collision, { ...b, hardInvalid: true }, 'days').winner,
    null,
  );
  const lt = section('SYN001.R11'),
    th = section('SYN001.R11.1', 2);
  th.format = 'HT1';
  th.theoryCode = lt.code;
  const source = catalog([lt, th]);
  const invalid = measurePlan(plan('A', [lt.code]), [source]),
    valid = measurePlan(plan('B', [lt.code, th.code]), [source]);
  assert.equal(invalid.hardInvalid, true);
  assert.equal(valid.hardInvalid, false);
  assert.equal(valid.credits, 3);
  assert.equal(recommendPlans(invalid, valid, 'balanced').winner, 'B');
  assert.equal(recommendPlans({ ...a, missing: 1 }, b, 'days').winner, null);
});
test('unknown references, credits and invalid recurrence block complete scoring and recommendation', () => {
  const [a, b] = alternatives();
  const missing = measurePlan(plan('A', ['missing']), []);
  assert.equal(missing.courses, null);
  assert.equal(missing.credits, null);
  assert.equal(missing.days, null);
  assert.equal(comparePlans(a, missing).scores[0], null);
  assert.equal(recommendPlans(a, missing, 'days').winner, null);
  const unsupported = measured([
    section('SYN001.R11', 1, '09:00', '09:45', '1'),
  ]);
  assert.equal(comparePlans(unsupported, unsupported).scores[0], null);
  const bad = section('SYN001.R11');
  bad.weekInterval = 0;
  assert.equal(measured([bad]).days, null);
  bad.weekInterval = 1;
  bad.endDate = '2029-11-18';
  assert.equal(measured([bad]).days, null);
  assert.equal(
    recommendPlans({ ...a, term: null }, b, 'balanced').winner,
    null,
  );
  assert.equal(
    recommendPlans(a, { ...b, term: '2027:2' }, 'balanced').winner,
    null,
  );
  assert.equal(
    recommendPlans(
      a,
      { ...b, plan: { ...b.plan, importId: 'other' } },
      'balanced',
    ).winner,
    null,
  );
});
test('substantially different workloads are flagged and never presented as equivalent alternatives', () => {
  const [a, b] = alternatives(),
    small = { ...a, courses: 1, credits: 3 },
    large = { ...b, courses: 8, credits: 24 };
  assert.equal(comparePlans(small, large).loadWarnings.length, 2);
  assert.equal(recommendPlans(small, large, 'days').winner, null);
  assert.match(recommendPlans(small, large, 'days').text, /tải học/);
});
test('measurement, week evaluation, scoring and recommendations never mutate saved plans or source snapshots', () => {
  const source = catalog([section('SYN001.R11'), section('SYN002.R11', 2)]),
    p = plan(
      'A',
      source.sections.map((s) => s.code),
    );
  const before = structuredClone({ source, p });
  function freeze(value: object) {
    Object.freeze(value);
    for (const child of Object.values(value))
      if (child && typeof child === 'object') freeze(child);
  }
  freeze(source);
  freeze(p);
  const m = measurePlan(p, [source]);
  evaluatePlanWeek(m, '2026-11-23');
  comparePlans(m, m);
  for (const preference of ['days', 'later', 'balanced'] as const)
    recommendPlans(m, m, preference);
  assert.deepEqual({ source, p }, before);
});
