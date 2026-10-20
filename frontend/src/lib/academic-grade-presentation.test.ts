import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  gradeField,
  profileSemester,
  withGrade,
} from './academic-grade-presentation.ts';
import {
  calculatePlan,
  emptyPlan,
  validatePlan,
  type PlanAttempt,
} from '../../../backend/src/academic/semester-plan.rules.ts';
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
