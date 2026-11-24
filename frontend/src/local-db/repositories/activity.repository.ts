import { DateTime } from 'luxon';
import { LocalDatabase } from '../database.ts';
import type { LocalEvent } from '../types.ts';

export function validateActivity(event: LocalEvent) {
  const zone = event.timezone ?? 'Asia/Ho_Chi_Minh';
  const start = DateTime.fromISO(`${event.date}T${event.start}`, { zone });
  const end = DateTime.fromISO(`${event.endDate ?? event.date}T${event.end}`, {
    zone,
  });
  if (
    !event.id ||
    !event.title.trim() ||
    event.title.length > 300 ||
    !['teaching', 'exam', 'deadline', 'personal'].includes(event.kind ?? '') ||
    !start.isValid ||
    !end.isValid ||
    (event.kind !== 'deadline' && !event.endUnknown && end <= start)
  )
    throw new Error('Hãy kiểm tra tên, ngày và giờ kết thúc.');
  if (
    end.diff(start, 'days').days > 366 ||
    (event.weekdays?.length &&
      (!event.recurrenceEnd ||
        !DateTime.fromISO(event.recurrenceEnd).isValid ||
        event.recurrenceEnd < event.date ||
        event.weekdays.some((d) => !Number.isInteger(d) || d < 1 || d > 7)))
  )
    throw new Error('Khoảng ngày hoặc lịch lặp không hợp lệ.');
  return event;
}
export class ActivityRepository {
  static save(event: LocalEvent, expected?: string | null) {
    validateActivity(event);
    return LocalDatabase.transaction(['events'], 'readwrite', async (tx) => {
      const id = event.seriesId ?? event.id;
      const current = await tx.get<LocalEvent>('events', id);
      if (
        expected !== undefined &&
        (!current || (current.updatedAt ?? null) !== expected)
      )
        throw new Error(
          'Sự kiện đã thay đổi ở tab khác; đóng và mở lại để chỉnh sửa.',
        );
      if (event.ics && current?.ics && event.recurrenceKey) {
        const {
          title,
          date,
          start,
          end,
          endDate,
          location,
          description,
          completedAt,
          course,
          examType,
          priority,
          endUnknown,
        } = event;
        await tx.put('events', {
          ...current,
          updatedAt: new Date().toISOString(),
          ics: {
            ...current.ics,
            userModified: true,
            overrides: {
              ...current.ics.overrides,
              [event.recurrenceKey]: {
                title,
                date,
                start,
                end,
                endDate,
                location,
                description,
                completedAt,
                course,
                examType,
                priority,
                endUnknown,
              },
            },
          },
        });
      } else if (current?.weekdays?.length && event.occurrenceDate) {
        if (event.date !== event.occurrenceDate)
          throw new Error('Lịch lặp cũ chỉ hỗ trợ chỉnh giờ trong cùng ngày.');
        await tx.put('events', {
          ...current,
          description: event.description,
          course: event.course,
          exceptions: [
            ...(current.exceptions ?? []).filter(
              (e) => e.date !== event.occurrenceDate,
            ),
            {
              date: event.occurrenceDate,
              title: event.title,
              start: event.start,
              end: event.end,
              location: event.location,
            },
          ],
          updatedAt: new Date().toISOString(),
        });
      } else
        await tx.put('events', {
          ...event,
          id,
          updatedAt: new Date().toISOString(),
        });
    });
  }
  static remove(event: LocalEvent, expected?: string | null) {
    return LocalDatabase.transaction(['events'], 'readwrite', async (tx) => {
      const id = event.seriesId ?? event.id;
      const current = await tx.get<LocalEvent>('events', id);
      if (
        expected !== undefined &&
        (!current || (current.updatedAt ?? null) !== expected)
      )
        throw new Error(
          'Sự kiện đã thay đổi ở tab khác; đóng và mở lại trước khi xóa.',
        );
      if (current?.ics && event.recurrenceKey)
        await tx.put('events', {
          ...current,
          ics: {
            ...current.ics,
            userModified: true,
            overrides: {
              ...current.ics.overrides,
              [event.recurrenceKey]: { cancelled: true },
            },
          },
          updatedAt: new Date().toISOString(),
        });
      else if (current?.weekdays?.length && event.occurrenceDate)
        await tx.put('events', {
          ...current,
          exceptions: [
            ...(current.exceptions ?? []).filter(
              (e) => e.date !== event.occurrenceDate,
            ),
            { date: event.occurrenceDate, cancelled: true },
          ],
          updatedAt: new Date().toISOString(),
        });
      else if (
        !current?.registrationPlanId &&
        !current?.registrationPlanIds?.length
      )
        await tx.delete('events', id);
      else
        throw new Error('Hãy dùng quản lý xác nhận để gỡ lịch lớp đã đăng ký.');
    });
  }
}
