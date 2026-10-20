import type { PlanAttempt } from '../../../backend/src/academic/semester-plan.rules.ts';

export type GradeField = 'actual' | 'expected';

export function gradeField(
  attempt: PlanAttempt,
  currentSemester: number | null,
): GradeField {
  if (attempt.actual !== null) return 'actual';
  if (attempt.expected !== null) return 'expected';
  return currentSemester !== null && attempt.semester < currentSemester
    ? 'actual'
    : 'expected';
}

export function profileSemester(value: string): number | null {
  const match = /^year-([1-9]\d*)-term-([12])$/.exec(value);
  return match ? (Number(match[1]) - 1) * 2 + Number(match[2]) : null;
}

export function withGrade(
  attempt: PlanAttempt,
  field: GradeField,
  value: string,
): PlanAttempt {
  return { ...attempt, [field]: value === '' ? null : Number(value) };
}
