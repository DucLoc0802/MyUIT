import { occurs } from '../../domain/calendar/calendar.rules.ts';
import { dateOnly } from '../../domain/common/dates.ts';
import { localDate } from '../../domain/learning-goals/goals.ts';
import {
  calendarSource,
  expandLocalCalendar,
} from '../../domain/calendar/local-calendar.ts';
import { LocalDatabase } from '../../local-db/database.ts';
import { ProfileRepository } from '../../local-db/repositories/profile.repository.ts';
import { RegistrationRepository } from '../../local-db/repositories/registration.repository.ts';
import { TimetableRepository } from '../../local-db/repositories/timetable.repository.ts';
import type { LocalEvent, LocalTimetableImport } from '../../local-db/types.ts';
import {
  periodTimes,
  weekDates,
  weekMonday,
} from '../../domain/timetable/weekly-events.ts';
const clock = /^([01]\d|2[0-3]):[0-5]\d$/;
function validateEvent(event: LocalEvent) {
  dateOnly(event.date);
  if (
    !event.id ||
    typeof event.title !== 'string' ||
    !event.title.trim() ||
    !clock.test(event.start) ||
    !clock.test(event.end) ||
    event.start >= event.end ||
    !['personal', 'study', 'meeting', 'class'].includes(event.category)
  )
    throw new Error('Tên, loại hoặc giờ sự kiện không hợp lệ.');
  if (event.weekdays?.some((d) => !Number.isInteger(d) || d < 1 || d > 7))
    throw new Error('Thứ lặp phải từ 1 đến 7.');
  if (
    event.weekdays?.length &&
    (!event.recurrenceEnd || event.recurrenceEnd < event.date)
  )
    throw new Error('Cần ngày kết thúc lặp hợp lệ.');
  if (event.recurrenceEnd) dateOnly(event.recurrenceEnd);
  return event;
}
export async function handleEvents(request: LocalRequest): Promise<unknown> {
  const { pathname, params, method, body } = request;
  if (pathname === '/events') {
    if (method === 'GET') {
      const from =
          params.get('from') ??
          localDate(
            new Date(),
            (await ProfileRepository.getProfile()).timezone,
          ),
        to = params.get('to') ?? from;
      return expandLocalCalendar(
        await TimetableRepository.getAllRawEvents(),
        from,
        to,
        await RegistrationRepository.getPlans(),
        (await LocalDatabase.getAll<LocalTimetableImport>('timetable_imports'))
          .filter((source) => source.kind !== 'ics')
          .flatMap((source) => source.sections),
      );
    }
    if (method === 'POST')
      return TimetableRepository.saveEvent(
        validateEvent({
          ...(body as LocalEvent),
          id: crypto.randomUUID(),
          location: (body as LocalEvent).location ?? '',
        }),
      );
  }
  if (pathname === '/events/week' && method === 'POST') {
    const data = body as {
      weekStart: string;
      weekdays: number[];
      title: string;
      category: LocalEvent['category'];
      description?: string;
      startPeriod: number;
      endPeriod: number;
      requestId: string;
    };
    dateOnly(data.weekStart);
    if (
      weekMonday(data.weekStart) !== data.weekStart ||
      !Array.isArray(data.weekdays) ||
      !data.weekdays.length ||
      data.weekdays.length > 7 ||
      new Set(data.weekdays).size !== data.weekdays.length ||
      data.weekdays.some((d) => !Number.isInteger(d) || d < 1 || d > 7) ||
      !data.requestId
    )
      throw new Error('Tuần hoặc các ngày được chọn không hợp lệ.');
    const times = periodTimes(data.startPeriod, data.endPeriod);
    return LocalDatabase.transaction(['events'], 'readwrite', async (tx) => {
      const result = [];
      for (const day of weekDates(data.weekStart, data.weekdays)) {
        const id = `${data.requestId}-${day}`;
        const existing = await tx.get<LocalEvent>('events', id);
        const event =
          existing ??
          validateEvent({
            id,
            title: data.title,
            category: data.category,
            description: data.description,
            date: day,
            ...times,
            location: '',
            weekdays: [],
            recurrenceEnd: null,
            updatedAt: new Date().toISOString(),
          });
        if (!existing) await tx.put('events', event);
        result.push(event);
      }
      return { items: result, created: result.length };
    });
  }
  const exception = pathname.match(
    /^\/events\/([^/]+)\/exceptions\/(\d{4}-\d{2}-\d{2})$/,
  );
  if (exception) {
    const [, id, date] = exception;
    dateOnly(date!);
    return LocalDatabase.transaction(['events'], 'readwrite', async (tx) => {
      const event = await tx.get<LocalEvent>('events', id!);
      if (!event) throw new Error('Không tìm thấy sự kiện.');
      const source = calendarSource(event);
      if (!occurs(source, date!))
        throw new Error('Ngày không thuộc chuỗi sự kiện.');
      const entries = (event.exceptions ?? []).filter((e) => e.date !== date);
      if (method === 'PUT') {
        const patch = body as {
          cancelled?: boolean;
          title?: string;
          start?: string;
          end?: string;
          location?: string;
        };
        if (patch.start || patch.end)
          validateEvent({
            ...event,
            start: patch.start ?? event.start,
            end: patch.end ?? event.end,
          });
        entries.push({ date: date!, ...patch });
      } else if (method !== 'DELETE')
        throw new Error('Thao tác ngoại lệ chưa hỗ trợ.');
      await tx.put('events', {
        ...event,
        exceptions: entries,
        updatedAt: new Date().toISOString(),
      });
      return { ok: true };
    });
  }
  const event = pathname.match(/^\/events\/([^/]+)$/);
  if (event) {
    const existing = await TimetableRepository.getEvent(event[1]!);
    if (!existing) throw new Error('Không tìm thấy sự kiện.');
    if (method === 'GET')
      return {
        ...existing,
        weekdays: existing.weekdays ?? [],
        exceptions: existing.exceptions ?? [],
      };
    if (method === 'PATCH')
      return LocalDatabase.transaction(['events'], 'readwrite', async (tx) => {
        const current = await tx.get<LocalEvent>('events', existing.id);
        if (!current) throw new Error('Sự kiện đã bị xóa ở tab khác.');
        const patch = body as Partial<LocalEvent>;
        if (patch.updatedAt && patch.updatedAt !== current.updatedAt)
          throw new Error('Sự kiện đã thay đổi; tải lại trước khi lưu.');
        const updated = validateEvent({
          ...current,
          ...patch,
          id: current.id,
          updatedAt: new Date().toISOString(),
        });
        await tx.put('events', updated);
        return updated;
      });
    if (method === 'DELETE') {
      if (existing.registrationPlanId || existing.registrationPlanIds?.length)
        throw new Error(
          'Hãy hủy một buổi hoặc quản lý nhóm đã xác nhận trước khi gỡ lịch.',
        );
      await TimetableRepository.deleteEvent(existing.id);
      return { ok: true };
    }
  }
  return NOT_HANDLED;
}

import { NOT_HANDLED, type LocalRequest } from './request.ts';
