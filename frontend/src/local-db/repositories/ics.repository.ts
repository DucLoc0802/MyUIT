import { LocalDatabase } from '../database.ts';
import type {
  LocalEvent,
  LocalTimetableImport,
  LocalRegistrationPlan,
} from '../types.ts';
import type { IcsCandidate } from '../../domain/calendar/ics-calendar.ts';
import { expandLocalCalendar } from '../../domain/calendar/local-calendar.ts';
import { expandIcs } from '../../domain/calendar/ics-calendar.ts';
import { DateTime } from 'luxon';
import { eventInstant } from '../../domain/calendar/calendar-model.ts';

function preserveOverrides(current: LocalEvent | null, incoming: LocalEvent) {
  const original = current?.ics?.overrides;
  if (!original || !current?.ics) return original;
  const result: NonNullable<NonNullable<LocalEvent['ics']>['overrides']> = {};
  for (const [key, patch] of Object.entries(original)) {
    const day = DateTime.fromISO(key, {
      zone: current.timezone ?? 'Asia/Ho_Chi_Minh',
    });
    const from = day.minus({ days: 2 }).toISODate()!,
      to = day.plus({ days: 2 }).toISODate()!;
    const next = expandIcs(incoming, from, to);
    if (next.some((e) => e.recurrenceKey === key)) {
      result[key] = patch;
      continue;
    }
    const old = expandIcs(
      { ...current, ics: { ...current.ics, overrides: undefined } },
      from,
      to,
    ).find((e) => e.recurrenceKey === key);
    const matches = old ? next.filter((e) => e.date === old.date) : [];
    if (matches.length !== 1)
      throw new Error(
        'Không thể ghép an toàn chỉnh sửa cá nhân với lịch mới. Hãy bỏ qua sự kiện này; bản cũ được giữ nguyên.',
      );
    result[matches[0]!.recurrenceKey!] = patch;
  }
  return result;
}

export type ImportStatus =
  'Mới' | 'Đã tồn tại' | 'Có thay đổi' | 'Có thể trùng' | 'Cần kiểm tra';
export interface ImportRow extends IcsCandidate {
  status: ImportStatus;
  previous?: LocalEvent;
  matches: LocalEvent[];
  action: 'save' | 'skip' | 'link';
}
export function previewIcs(
  candidates: IcsCandidate[],
  existing: LocalEvent[],
): ImportRow[] {
  return candidates.map((c) => {
    const previous = existing.find((e) => e.id === c.event.id);
    const event =
      !c.event.date && previous
        ? {
            ...c.event,
            kind: previous.kind,
            category: previous.category,
            title: previous.title,
            date: previous.date,
            start: previous.start,
            end: previous.end,
            endDate: previous.endDate,
          }
        : c.event;
    const warnings = [
      ...c.warnings,
      ...(!event.date
        ? [
            'Bản hủy chưa có sự kiện gốc để đối chiếu ngày; giữ ở trạng thái cần kiểm tra.',
          ]
        : []),
    ];
    const matches = existing.filter(
      (e) =>
        e.id !== c.event.id &&
        (e.title === c.event.title ||
          (!!e.importedClass?.courseCode &&
            c.event.title.includes(e.importedClass.courseCode))) &&
        e.start === c.event.start &&
        e.end === c.event.end,
    );
    const status: ImportStatus = warnings.length
      ? 'Cần kiểm tra'
      : previous
        ? previous.ics?.calendar === c.event.ics?.calendar
          ? 'Đã tồn tại'
          : 'Có thay đổi'
        : matches.length
          ? 'Có thể trùng'
          : 'Mới';
    return {
      ...c,
      event,
      warnings,
      previous,
      matches,
      status,
      action:
        ['Mới', 'Có thay đổi'].includes(status) &&
        !previous?.ics?.userModified &&
        (c.event.ics?.revision ?? 0) >= (previous?.ics?.revision ?? 0)
          ? 'save'
          : 'skip',
    };
  });
}
export class IcsRepository {
  static async sources() {
    return (
      await LocalDatabase.getAll<LocalTimetableImport>('timetable_imports')
    ).filter((s) => s.kind === 'ics');
  }
  static async commit(source: LocalTimetableImport, rows: ImportRow[]) {
    if (
      source.kind !== 'ics' ||
      !source.id ||
      rows.some((r) => r.event.ics?.sourceId !== source.id)
    )
      throw new Error('Nguồn nhập không hợp lệ.');
    return LocalDatabase.transaction(
      ['events', 'timetable_imports'],
      'readwrite',
      async (tx) => {
        let added = 0,
          updated = 0,
          skipped = 0;
        for (const row of rows) {
          if (row.action === 'skip' || row.warnings.length) {
            skipped++;
            continue;
          }
          if (!row.event.kind)
            throw new Error('Hãy phân loại tất cả sự kiện muốn lưu.');
          const current = await tx.get<LocalEvent>('events', row.event.id);
          if (JSON.stringify(current) !== JSON.stringify(row.previous ?? null))
            throw new Error(
              'Lịch đã thay đổi ở tab khác. Hãy chọn lại tệp để xem trước.',
            );
          if (current && current.ics!.revision > row.event.ics!.revision)
            throw new Error(
              'Bản nhập cũ hơn dữ liệu hiện có; hãy bỏ qua sự kiện này.',
            );
          const event = {
            ...current,
            ...row.event,
            ics: {
              ...row.event.ics!,
              overrides: preserveOverrides(current, row.event),
              userModified: current?.ics?.userModified,
              linkedEventIds:
                row.action === 'link'
                  ? row.matches
                      .filter((m) => m.category === 'class')
                      .map((m) => m.id)
                  : current?.ics?.linkedEventIds,
            },
            updatedAt: new Date().toISOString(),
          };
          await tx.put('events', event);
          if (current) updated++;
          else added++;
        }
        await tx.put('timetable_imports', source);
        return { added, updated, skipped };
      },
    );
  }
  static async removeSource(id: string) {
    return LocalDatabase.transaction(
      ['events', 'timetable_imports', 'registration_plans'],
      'readwrite',
      async (tx) => {
        const events = (await tx.all<LocalEvent>('events')).filter(
          (e) => e.ics?.sourceId === id,
        );
        const plans = await tx.all<LocalRegistrationPlan>('registration_plans');
        if (
          events.some(
            (e) =>
              e.registrationPlanId ||
              e.registrationPlanIds?.length ||
              plans.some((p) => p.selectedCodes.includes(e.id)),
          )
        )
          throw new Error(
            'Có phương án đang tham chiếu buổi học nhập này. Giữ nguồn và kiểm tra liên kết phương án trước khi xóa.',
          );
        for (const event of events) await tx.delete('events', event.id);
        await tx.delete('timetable_imports', id);
      },
    );
  }
  static async conflictsFor(event: LocalEvent) {
    const all = await LocalDatabase.getAll<LocalEvent>('events');
    const from = event.date,
      to =
        !event.occurrenceDate && event.weekdays?.length
          ? (event.recurrenceEnd ?? event.date)
          : (event.endDate ?? event.date);
    const expanded = expandLocalCalendar(all, from, to).items.filter(
      (other) => other.id !== event.id,
    );
    const candidates =
      !event.occurrenceDate && !event.ics && event.weekdays?.length
        ? expandLocalCalendar([event], from, to).items
        : [event];
    return expanded.filter(
      (other) =>
        other.kind !== 'deadline' &&
        event.kind !== 'deadline' &&
        candidates.some(
          (c) =>
            eventInstant(c) < Date.parse(other.endsAt) &&
            Date.parse(other.startsAt) <
              DateTime.fromISO(`${c.endDate ?? c.date}T${c.end}`, {
                zone: c.timezone ?? 'Asia/Ho_Chi_Minh',
              }).toMillis(),
        ),
    );
  }
}
