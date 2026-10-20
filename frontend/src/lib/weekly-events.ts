import { ACADEMIC_PERIODS } from './academic-periods.ts';
export function weekMonday(date: string) {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}
export function weekDates(monday: string, weekdays: number[]) {
  return [...weekdays]
    .sort((a, b) => a - b)
    .map((day) => {
      const d = new Date(`${monday}T12:00:00Z`);
      d.setUTCDate(d.getUTCDate() + day - 1);
      return d.toISOString().slice(0, 10);
    });
}
export function periodTimes(first: number, last: number) {
  const start = ACADEMIC_PERIODS.find((p) => p.number === first),
    end = ACADEMIC_PERIODS.find((p) => p.number === last);
  if (!start || !end || last < first)
    throw new Error('Chọn tiết kết thúc bằng hoặc sau tiết bắt đầu.');
  return { start: start.start, end: end.end };
}
