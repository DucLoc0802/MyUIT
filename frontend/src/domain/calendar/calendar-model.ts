import type { CalendarMetadata } from './calendar-event.types.ts';
export type { CalendarMetadata } from './calendar-event.types.ts';
import { DateTime } from 'luxon';

import type { EventKind } from './calendar-event.types.ts';
export type { EventKind } from './calendar-event.types.ts';

export const eventKind = (
  e: CalendarMetadata & { category?: string; importedClass?: unknown },
): EventKind =>
  e.kind ??
  (e.importedClass || e.category === 'class' ? 'teaching' : 'personal');
export const kindLabels: Record<EventKind, string> = {
  teaching: 'Buổi học',
  exam: 'Lịch thi',
  deadline: 'Deadline',
  personal: 'Sự kiện cá nhân',
};
export function eventInstant(e: {
  date: string;
  start: string;
  timezone?: string;
}) {
  return DateTime.fromISO(`${e.date}T${e.start}`, {
    zone: e.timezone ?? 'Asia/Ho_Chi_Minh',
  }).toMillis();
}
export function urgency(
  e: CalendarMetadata & { date: string; start: string; timezone?: string },
  now = Date.now(),
) {
  if (e.completedAt) return 'Đã hoàn thành';
  const remaining = eventInstant(e) - now;
  return remaining < 0
    ? 'Quá hạn'
    : remaining <= 48 * 3600000
      ? 'Sắp đến hạn'
      : 'Bình thường';
}
