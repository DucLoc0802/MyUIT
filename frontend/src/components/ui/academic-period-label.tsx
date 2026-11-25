import type { ACADEMIC_PERIODS } from '@/domain/timetable/academic-periods';

export function AcademicPeriodLabel({
  period,
}: {
  period: (typeof ACADEMIC_PERIODS)[number];
}) {
  return (
    <span className="academic-period-label">
      <strong>Tiết {period.number}</strong>
      <small>
        {period.start}–{period.end}
      </small>
    </span>
  );
}
