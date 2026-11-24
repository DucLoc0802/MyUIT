import type { PlanAttempt } from '../../domain/academic/semester-plan.rules.ts';

export type GradeField = 'actual' | 'expected';

export function gradeField(
  attempt: PlanAttempt,
  currentSemester: number | null,
): GradeField {
  if (attempt.gradeMode) return attempt.gradeMode;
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

export function toggleGrade(
  attempt: PlanAttempt,
  currentSemester: number | null,
): PlanAttempt {
  if (attempt.kind !== 'numeric') return attempt;
  const from = gradeField(attempt, currentSemester);
  const to: GradeField = from === 'actual' ? 'expected' : 'actual';
  // Two existing records are independent: select the other editor, never overwrite
  // either score. The calculation engine continues to prioritize actual grades.
  if (attempt.actual !== null && attempt.expected !== null)
    return { ...attempt, gradeMode: to };
  // A single score is reclassified, not copied into two competing records.
  // This also retains an empty selection without manufacturing a grade.
  return {
    ...attempt,
    [from]: null,
    [to]: attempt[from] ?? attempt[to],
    gradeMode: to,
  };
}
