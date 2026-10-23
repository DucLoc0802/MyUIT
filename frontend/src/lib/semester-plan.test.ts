import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculatePlan,
  emptyPlan,
  validatePlan,
  type PlanAttempt,
} from '../domain/academic/semester-plan.rules.ts';
const attempt = (
  id: string,
  actual: number | null,
  credits = 3,
  semester = 1,
  extra: Partial<PlanAttempt> = {},
): PlanAttempt => ({
  id,
  courseCode: id,
  courseName: id,
  credits,
  semester,
  actual,
  expected: null,
  lectureCredits: null,
  practiceCredits: null,
  kind: 'numeric',
  result: 'unknown',
  attemptType: 'initial',
  catalogCode: null,
  programId: null,
  ...extra,
});
const calc = (...attempts: PlanAttempt[]) =>
  calculatePlan({ ...emptyPlan(), attempts });
test('passing grade and unequal academic credits produce weighted averages', () => {
  assert.equal(calc(attempt('A', 8)).actual.cumulativeAverage, 8);
  assert.equal(
    calc(attempt('A', 8, 3), attempt('B', 6, 1)).actual.generalAverage,
    7.5,
  );
});
test('failed grade contributes to semester/general but earns no cumulative credits', () => {
  const c = calc(attempt('A', 8, 3), attempt('B', 4, 3));
  assert.equal(c.terms[0]!.actual, 6);
  assert.equal(c.actual.generalAverage, 6);
  assert.equal(c.actual.cumulativeAverage, 8);
  assert.equal(c.actual.earnedCredits, 3);
});
test('retake preserves failed semester and highest grade earns credits only once', () => {
  const c = calc(
    attempt('1', 3, 4, 1, { courseCode: 'A' }),
    attempt('2', 7, 4, 2, { courseCode: 'a', attemptType: 'retake' }),
  );
  assert.equal(c.terms[0]!.actual, 3);
  assert.equal(c.terms[1]!.actual, 7);
  assert.equal(c.actual.generalAverage, 7);
  assert.equal(c.actual.cumulativeAverage, 7);
  assert.equal(c.actual.earnedCredits, 4);
});
test('higher and lower improvements keep highest eligible grade across many attempts', () => {
  const c = calc(
    ...[7, 9, 5, 8].map((g, i) =>
      attempt(String(i), g, 3, i + 1, {
        catalogCode: 'A',
        attemptType: 'improvement',
      }),
    ),
  );
  assert.equal(c.actual.cumulativeAverage, 9);
  assert.equal(c.actual.generalAverage, 9);
  assert.equal(c.actual.earnedCredits, 3);
  assert.equal(c.terms[2]!.actual, 5);
});
test('conditional passed/failed results never enter GPA or earned GPA credits', () => {
  const c = calc(
    attempt('A', 8),
    attempt('PE', null, 4, 1, { kind: 'conditional', result: 'failed' }),
    attempt('DEF', null, 8, 1, { kind: 'conditional', result: 'passed' }),
  );
  assert.equal(c.actual.cumulativeAverage, 8);
  assert.equal(c.actual.earnedCredits, 3);
  assert.throws(() =>
    validatePlan({
      ...emptyPlan(),
      attempts: [
        attempt('PE', 0, 3, 1, { kind: 'conditional', result: 'failed' }),
      ],
    }),
  );
});
test('blank grade differs from numeric zero and no eligible credits yields null', () => {
  const c = calc(attempt('A', null), attempt('B', 0));
  assert.equal(c.actual.generalAverage, 0);
  assert.equal(c.actual.cumulativeAverage, null);
  assert.equal(c.actual.earnedCredits, 0);
  assert.equal(calc().actual.generalAverage, null);
});
test('summer entered into semester two uses that semester grouping', () => {
  const c = calc(attempt('A', 7, 2, 2), attempt('summer', 9, 2, 2));
  assert.equal(c.terms[1]!.actual, 8);
  assert.equal(c.terms.length, 8);
});
test('expected edits propagate across every subsequent cumulative term', () => {
  const rows = [
    attempt('A', 6, 3, 1),
    attempt('B', null, 3, 5, { expected: 8 }),
    attempt('C', null, 3, 8, { expected: 10 }),
  ];
  const before = calc(...rows),
    after = calc(
      ...rows.map((a) => (a.courseCode === 'B' ? { ...a, expected: 10 } : a)),
    );
  assert.equal(before.terms[4]!.projectedCumulative, 7);
  assert.equal(after.terms[4]!.projectedCumulative, 8);
  assert.equal(after.terms[5]!.projectedCumulative, 8);
  assert.equal(after.terms[6]!.projectedCumulative, 8);
  assert.equal(before.projected.cumulativeAverage, 8);
  assert.equal(after.projected.cumulativeAverage, 8.67);
});
test('actual grade overrides expected and projected repeats do not double count', () => {
  const c = calc(
    attempt('1', 8, 4, 1, { expected: 10, courseCode: 'A' }),
    attempt('2', null, 4, 2, { courseCode: 'A', expected: 7 }),
  );
  assert.equal(c.projected.cumulativeAverage, 8);
  assert.equal(c.projected.earnedCredits, 4);
  assert.equal(c.terms[0]!.projected, 8);
});
test('target bound rounds upward and repeated/unresolved scenarios are honest', () => {
  const p = {
    ...emptyPlan(),
    target: 8,
    attempts: [attempt('A', 6, 3), attempt('B', null, 3, 2, { expected: 10 })],
  };
  assert.equal(calculatePlan(p).requiredAverage, 10);
  assert.equal(calculatePlan(p).targetReached, true);
  assert.equal(
    calculatePlan({ ...p, attempts: [...p.attempts, attempt('C', null)] })
      .targetReached,
    null,
  );
  assert.equal(
    calculatePlan({
      ...p,
      attempts: [
        ...p.attempts,
        attempt('rep', null, 3, 2, { courseCode: 'A' }),
      ],
    }).requiredAverage,
    null,
  );
});
test('decimal ties round once at two places and personal LT/TH use academic credits', () => {
  const c = calc(attempt('A', 8, 0.1), attempt('B', 8.1, 0.1));
  assert.equal(c.actual.cumulativeAverage, 8.05);
  assert.equal(
    calc(attempt('A', 8, 19), attempt('B', 8.1, 1)).actual.cumulativeAverage,
    8.01,
  );
  const plan = validatePlan({
    ...emptyPlan(),
    attempts: [
      attempt('A', 8, 4, 1, { lectureCredits: 3, practiceCredits: 1 }),
      attempt('B', 6, 2),
    ],
  });
  assert.equal(calculatePlan(plan).actual.generalAverage, 7.33);
  assert.throws(() =>
    validatePlan({ ...plan, attempts: [{ ...plan.attempts[0], credits: 5 }] }),
  );
});
test('conflicting repeated credit/kind snapshots block cumulative metrics without erasing semesters', () => {
  const c = calc(
    attempt('1', 9, 3, 1, { courseCode: 'A' }),
    attempt('2', 8, 4, 2, { courseCode: 'A' }),
  );
  assert.equal(c.actual.cumulativeAverage, null);
  assert.equal(c.actual.generalAverage, null);
  assert.equal(c.actual.conflict, true);
  assert.equal(c.terms[0]!.actual, 9);
});
test('validation rejects malformed input, excess precision, duplicate IDs and legacy codes; preserves input', () => {
  const good = { ...emptyPlan(), attempts: [attempt('A', 7.5)] },
    original = JSON.stringify(good);
  validatePlan(good);
  assert.equal(JSON.stringify(good), original);
  for (const actual of [-1, 10.1, 7.55, 'I', NaN])
    assert.throws(() =>
      validatePlan({ ...good, attempts: [{ ...good.attempts[0], actual }] }),
    );
  assert.throws(() =>
    validatePlan({ ...good, attempts: [good.attempts[0], good.attempts[0]] }),
  );
  assert.equal(validatePlan({ ...good, semesterCount: 7 }).semesterCount, 7);
  assert.throws(() => validatePlan({ ...good, semesterCount: 41 }));
  assert.throws(() =>
    validatePlan({ ...good, attempts: [{ ...good.attempts[0], semester: 9 }] }),
  );
});
