import { DateTime } from 'luxon';

export type EventKind = 'teaching' | 'exam' | 'deadline' | 'personal';
export interface CalendarMetadata {
  portalClass?: import('./uit-portal-ics.ts').PortalClass;
  schemaVersion?: 2;
  kind?: EventKind;
  endDate?: string;
  allDay?: boolean;
  course?: string;
  examType?: 'midterm' | 'final' | 'quiz' | 'presentation' | 'other';
  priority?: 'low' | 'normal' | 'high';
  completedAt?: string | null;
  endUnknown?: boolean;
  ics?: {
    sourceId: string;
    uid: string;
    calendar: string;
    revision: number;
    linkedEventIds?: string[];
    userModified?: boolean;
    overrides?: Record<
      string,
      {
        title?: string;
        date?: string;
        start?: string;
        end?: string;
        endDate?: string;
        location?: string;
        description?: string;
        course?: string;
        examType?: CalendarMetadata['examType'];
        priority?: CalendarMetadata['priority'];
        completedAt?: string | null;
        cancelled?: boolean;
        endUnknown?: boolean;
      }
    >;
  };
  recurrenceKey?: string;
}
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
