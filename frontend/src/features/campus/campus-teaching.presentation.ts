import { DateTime } from 'luxon';
import { eventInstant } from '../../domain/calendar/calendar-model.ts';
import type { CalendarEvent } from '../../domain/calendar/calendar-event.types.ts';
import type { campusTeaching } from './campus-academics.ts';
export type TeachingOccurrence = ReturnType<
  typeof campusTeaching
>['today'][number];
export function teachingPresentation(
  row: TeachingOccurrence,
  now: number,
  zone: string,
  primary = true,
) {
  const start = DateTime.fromMillis(row.start, { zone }).setLocale('vi');
  const end = DateTime.fromMillis(row.end, { zone }).setLocale('vi');
  const current = DateTime.fromMillis(now, { zone });
  const isToday = start.toISODate() === current.toISODate();
  const isTomorrow =
    start.toISODate() === current.plus({ days: 1 }).toISODate();
  const active =
    !row.event.allDay &&
    !row.event.endUnknown &&
    row.start <= now &&
    row.end > now;
  const finished = row.end <= now;
  const status = active
    ? 'Đang học'
    : finished
      ? 'Đã kết thúc'
      : row.event.allDay
        ? 'Buổi học cả ngày'
        : isToday
          ? primary && row.start > now
            ? 'Lớp tiếp theo hôm nay'
            : 'Buổi học hôm nay'
          : 'Buổi học sắp tới';
  const absoluteDate = start.toFormat(
    start.year === current.year ? 'dd/MM' : 'dd/MM/yyyy',
  );
  const dateLabel = `${isToday ? 'Hôm nay' : isTomorrow ? 'Ngày mai' : start.toFormat('cccc')} · ${absoluteDate}`;
  const timeLabel = row.event.allDay
    ? 'Cả ngày'
    : row.event.endUnknown
      ? `${start.toFormat('HH:mm')} · Chưa rõ giờ kết thúc`
      : `${start.toFormat('HH:mm')}–${end.toFormat('HH:mm')}${start.toISODate() !== end.toISODate() ? ` · kết thúc ${end.toFormat('dd/MM')}` : ''}`;
  const code =
    row.event.importedClass?.code ??
    row.event.portalClass?.code ??
    row.event.course ??
    '';
  const escaped = code.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  let title = row.event.title.trim();
  if (code)
    title = title
      .replace(new RegExp(`^${escaped}\\s*[·:–—-]\\s*`, 'i'), '')
      .replace(new RegExp(`\\s*\\(${escaped}\\)\\s*$`, 'i'), '')
      .trim();
  return {
    status,
    dateLabel,
    timeLabel,
    title: title || row.event.title,
    code: code && !title.includes(code) ? code : '',
    state: active
      ? 'active'
      : finished
        ? 'finished'
        : isToday
          ? 'today'
          : 'future',
    location: row.event.location?.trim() || null,
  };
}
export function teachingAvailability(
  schedule: ReturnType<typeof campusTeaching>,
  hasSchedule: boolean,
) {
  return {
    todayMessage: !schedule.today.length
      ? 'Không có buổi học hôm nay.'
      : !schedule.remaining.length
        ? 'Các buổi học hôm nay đã kết thúc.'
        : null,
    upcomingMessage: !schedule.next
      ? 'Chưa có buổi học sắp tới trong 62 ngày.'
      : null,
    importHref: !hasSchedule && !schedule.next ? '/calendar?import=ics' : null,
  };
}
export function campusDueToday(
  events: CalendarEvent[],
  now: number,
  zone: string,
) {
  const date = DateTime.fromMillis(now, { zone }).toISODate();
  return events.filter(
    (e) =>
      !e.completedAt &&
      (e.kind === 'exam' || e.kind === 'deadline') &&
      DateTime.fromMillis(eventInstant(e), { zone }).toISODate() === date,
  ).length;
}
