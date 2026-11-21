'use client';
import {
  calculatePlan,
  type SemesterPlan,
} from '@/domain/academic/semester-plan.rules.ts';
import { shown } from '@/features/academic-planner/model/semester-planner.model';
export function SemesterAverage({
  term,
  plan,
  calculation,
}: {
  term: number;
  plan: SemesterPlan;
  calculation: ReturnType<typeof calculatePlan> | null;
}) {
  const rows = plan.attempts.filter((a) => a.semester === term);
  if (!rows.length) return null;
  const values = calculation?.terms[term - 1];
  const actual = values?.actual ?? null;
  const projected = values?.projected ?? null;
  const hasExpected = rows.some(
    (a) => a.kind === 'numeric' && a.actual === null && a.expected !== null,
  );
  return (
    <p className="semester-average">
      {actual !== null ? (
        <>
          <strong>ĐTBHK: {shown(actual)}</strong>
          {hasExpected && projected !== actual
            ? ' · Dự kiến: ' + shown(projected)
            : ''}
        </>
      ) : hasExpected && projected !== null ? (
        <strong>ĐTBHK dự kiến: {shown(projected)}</strong>
      ) : (
        'Chưa có điểm tính ĐTBHK.'
      )}
    </p>
  );
}
