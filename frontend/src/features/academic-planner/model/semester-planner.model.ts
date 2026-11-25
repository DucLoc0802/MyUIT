import { type PlanAttempt } from '@/domain/academic/semester-plan.rules.ts';
export const shown = (value: number | null) =>
  value === null ? 'Chưa có' : value.toFixed(2);

export const termName = (term: number) =>
  `Kỳ ${term % 2 ? 1 : 2} – Năm ${Math.ceil(term / 2)}`;

export const newAttempt = (semester: number): PlanAttempt => ({
  id: crypto.randomUUID(),
  semester,
  courseCode: '',
  courseName: '',
  credits: 0,
  lectureCredits: null,
  practiceCredits: null,
  actual: null,
  expected: null,
  kind: 'numeric',
  result: 'unknown',
  attemptType: 'initial',
  catalogCode: null,
  programId: null,
});
