import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  gradeField,
  profileSemester,
  withGrade,
  toggleGrade,
} from './academic-grade-presentation.ts';
import {
  calculatePlan,
  emptyPlan,
  validatePlan,
  type PlanAttempt,
} from '../../domain/academic/semester-plan.rules.ts';
const row = (values: Partial<PlanAttempt> = {}): PlanAttempt => ({
  id: 'attempt',
  courseCode: 'SYN',
  courseName: 'Synthetic',
  semester: 1,
  credits: 3,
  lectureCredits: null,
  practiceCredits: null,
  actual: null,
  expected: null,
  kind: 'numeric',
  result: 'unknown',
  attemptType: 'initial',
  catalogCode: null,
  programId: null,
  ...values,
});

test('single-score toggles reclassify without changing the score or GPA formulas', () => {
  let attempt = row({ expected: 8 });
  for (let i = 0; i < 10; i++) {
    attempt = toggleGrade(attempt, null);
    const actual = i % 2 === 0;
    assert.equal(gradeField(attempt, null), actual ? 'actual' : 'expected');
    assert.equal(attempt[gradeField(attempt, null)], 8);
    assert.equal(attempt[actual ? 'expected' : 'actual'], null);
    const result = calculatePlan(
      validatePlan({ ...emptyPlan(), attempts: [attempt] }),
    );
    assert.equal(result.actual.cumulativeAverage, actual ? 8 : null);
    assert.equal(result.projected.cumulativeAverage, 8);
  }
  const zero = toggleGrade(row({ actual: 0 }), null);
  assert.equal(zero.expected, 0);
  assert.equal(zero.actual, null);
});

test('empty mode survives validation and later entry; invalid modes and scores are rejected', () => {
  const attempt = toggleGrade(row(), null);
  const saved = validatePlan({ ...emptyPlan(), attempts: [attempt] })
    .attempts[0]!;
  assert.equal(gradeField(saved, null), 'actual');
  assert.equal(saved.actual, null);
  assert.equal(saved.expected, null);
  assert.equal(withGrade(saved, gradeField(saved, null), '8').actual, 8);
  assert.equal(
    calculatePlan({ ...emptyPlan(), attempts: [saved] }).actual.generalAverage,
    null,
  );
  assert.throws(() =>
    validatePlan({
      ...emptyPlan(),
      attempts: [{ ...saved, gradeMode: 'other' }],
    }),
  );
  assert.throws(() =>
    validatePlan({
      ...emptyPlan(),
      attempts: [toggleGrade(row({ expected: 11 }), null)],
    }),
  );
});

test('distinct actual and projected records remain independent with actual GPA precedence', () => {
  const original = row({ actual: 7, expected: 9 });
  const selected = toggleGrade(original, null);
  assert.equal(selected.actual, 7);
  assert.equal(selected.expected, 9);
  assert.equal(gradeField(selected, null), 'expected');
  assert.equal(
    calculatePlan({ ...emptyPlan(), attempts: [selected] }).projected
      .cumulativeAverage,
    7,
  );
  assert.deepEqual(toggleGrade(selected, null), {
    ...original,
    gradeMode: 'actual',
  });
  assert.equal(withGrade(selected, 'expected', '8').actual, 7);
  assert.equal(gradeField(row({ actual: 7 }), null), 'actual');
});

test('toggles preserve unknown credits, conditional records and retake aggregation', () => {
  const unknown = row({
    id: 'unknown',
    credits: 0,
    creditsUnknown: true,
    expected: 9,
  });
  const conditional = row({
    id: 'conditional',
    courseCode: 'PE',
    kind: 'conditional',
    credits: 0,
    result: 'passed',
  });
  assert.equal(toggleGrade(conditional, null), conditional);
  const other = row({
    id: 'other',
    courseCode: 'OTHER',
    semester: 2,
    actual: 6,
  });
  const attempts = [
    row({ actual: 4 }),
    row({ id: 'repeat', semester: 2, expected: 8, attemptType: 'retake' }),
    unknown,
    conditional,
    other,
  ];
  const next = attempts.map((a) =>
    a.id === 'repeat' || a.id === 'unknown' ? toggleGrade(a, null) : a,
  );
  assert.equal(next[4], other);
  const calculation = calculatePlan(
    validatePlan({ ...emptyPlan(), attempts: next }),
  );
  assert.equal(calculation.actual.cumulativeAverage, 7);
  assert.equal(calculation.actual.earnedCredits, 6);
  assert.equal(calculation.incomplete, true);
  assert.equal(next[2]!.actual, 9);
});

test('grade presentation prioritizes actual without moving or deleting the projected value', () => {
  const both = row({ actual: 7.5, expected: 9 });
  assert.equal(gradeField(both, 1), 'actual');
  const edited = withGrade(both, 'actual', '8');
  assert.equal(edited.actual, 8);
  assert.equal(edited.expected, 9);
  const cleared = withGrade(edited, 'actual', '');
  assert.equal(cleared.actual, null);
  assert.equal(gradeField(cleared, null), 'expected');
  assert.equal(withGrade(cleared, 'expected', '').expected, null);
  assert.equal(withGrade(cleared, 'expected', '0').expected, 0);
  assert.equal(gradeField(row({ expected: 8 }), 6), 'expected');
});

test('only an explicitly saved profile semester suggests a type for an empty grade', () => {
  assert.equal(profileSemester('year-3-term-1'), 5);
  assert.equal(profileSemester(''), null);
  assert.equal(profileSemester('2026-10-19'), null);
  assert.equal(gradeField(row(), 5), 'actual');
  assert.equal(gradeField(row({ semester: 5 }), 5), 'expected');
  assert.equal(gradeField(row({ semester: 6 }), 5), 'expected');
  assert.equal(gradeField(row(), null), 'expected');
  assert.equal(row().actual, null);
});

test('single-field edits retain validation, actual precedence and repeat-credit calculations', () => {
  const plan = {
    ...emptyPlan(),
    attempts: [
      row({ actual: 4, expected: 9 }),
      row({ id: 'repeat', semester: 2, expected: 8, attemptType: 'retake' }),
      row({
        id: 'conditional',
        courseCode: 'PE',
        credits: 0,
        kind: 'conditional',
        result: 'passed',
      }),
    ],
  };
  const before = calculatePlan(validatePlan(plan));
  assert.equal(before.actual.generalAverage, 4);
  assert.equal(before.projected.cumulativeAverage, 8);
  assert.equal(before.projected.earnedCredits, 3);
  const next = {
    ...plan,
    attempts: plan.attempts.map((a) =>
      a.id === 'repeat' ? withGrade(a, 'expected', '9') : a,
    ),
  };
  assert.equal(
    calculatePlan(validatePlan(next)).projected.cumulativeAverage,
    9,
  );
  assert.equal(plan.attempts[0]!.expected, 9);
  for (const value of ['11', '7.55', '-1'])
    assert.throws(() =>
      validatePlan({ ...plan, attempts: [withGrade(row(), 'actual', value)] }),
    );
});
