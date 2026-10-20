import { UnprocessableEntityException } from '@nestjs/common';
import { DateTime } from 'luxon';
export const iso = (date: Date) => date.toISOString().slice(0, 10);
export function dateOnly(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !DateTime.fromISO(value).isValid)
    throw new UnprocessableEntityException('Ngày không hợp lệ.');
  return new Date(`${value}T00:00:00Z`);
}
export const todayIn = (zone: string) =>
  DateTime.now().setZone(zone).toISODate()!;
export const shift = (date: string, days: number) =>
  DateTime.fromISO(date, { zone: 'UTC' }).plus({ days }).toISODate()!;
export function range(from: string, to: string, max = 366) {
  dateOnly(from);
  dateOnly(to);
  if (
    from > to ||
    DateTime.fromISO(to).diff(DateTime.fromISO(from), 'days').days >= max
  )
    throw new UnprocessableEntityException(`Khoảng ngày tối đa ${max} ngày.`);
}
export function stats(
  entries: { date: Date; checkedIn: boolean }[],
  start: Date,
  end: Date,
  today: string,
) {
  const checked = new Set(
    entries
      .filter(
        (e) =>
          e.checkedIn &&
          e.date >= start &&
          e.date <= end &&
          iso(e.date) <= today,
      )
      .map((e) => iso(e.date)),
  );
  let cursor = checked.has(today) ? today : shift(today, -1);
  let streak = 0;
  while (checked.has(cursor)) {
    streak++;
    cursor = shift(cursor, -1);
  }
  const first = today < iso(start) ? iso(start) : today;
  return {
    asOfDate: today,
    currentStreak: streak,
    totalStudyDays: checked.size,
    remainingDays: Math.max(
      0,
      Math.round(
        DateTime.fromISO(iso(end)).diff(DateTime.fromISO(first), 'days').days,
      ) + 1,
    ),
  };
}
