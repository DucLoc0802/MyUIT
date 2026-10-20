import { ACADEMIC_PERIODS } from '../../../backend/src/calendar/academic-periods.ts';
export { ACADEMIC_PERIODS };

export function inferPeriods(start: string, end: string) {
  const first = ACADEMIC_PERIODS.findIndex((p) => p.start === start);
  const last = ACADEMIC_PERIODS.findIndex((p) => p.end === end);
  // A clock-only meeting cannot imply teaching through the lunch break.
  if (first < 0 || last < first || (first < 5 && last >= 5)) return [];
  return ACADEMIC_PERIODS.slice(first, last + 1).map((p) => p.number);
}
