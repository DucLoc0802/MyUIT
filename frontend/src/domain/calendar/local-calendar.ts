import {
  expand,
  occurs,
  overlaps,
  type ScheduledEvent,
} from './calendar.rules.ts';
import { dateOnly, range } from '../common/dates.ts';
import type { LocalEvent, LocalRegistrationPlan } from '../../local-db/types.ts';
import { DateTime } from 'luxon';
import { expandIcs } from './ics-calendar.ts';
import type { CalendarMetadata } from './calendar-model.ts';
import { shiftDate } from '../learning-goals/goals.ts';
import {
  normalizePortalClasses,
  type PortalCatalogEntry,
} from './uit-portal-ics.ts';
import type { ImportedClass } from '../timetable/personal-timetable.ts';
export function calendarSource(event: LocalEvent): ScheduledEvent {
  return {
    ...event,
    date: dateOnly(event.date),
    timezone: event.timezone ?? 'Asia/Ho_Chi_Minh',
    description: event.description ?? '',
    location: event.location ?? '',
    weekdays: event.weekdays ?? [],
    recurrenceEnd: event.recurrenceEnd ? dateOnly(event.recurrenceEnd) : null,
    exceptions: (event.exceptions ?? []).map((e) => ({
      date: dateOnly(e.date),
      cancelled: e.cancelled ?? false,
      title: e.title ?? null,
      start: e.start ?? null,
      end: e.end ?? null,
      location: e.location ?? null,
    })),
  };
}
export function expandLocalCalendar(
  events: LocalEvent[],
  from: string,
  to: string,
  plans: LocalRegistrationPlan[] = [],
  catalog: PortalCatalogEntry[] = [],
) {
  range(from, to, 367);
  const items: (ReturnType<typeof expand>[number] &
      CalendarMetadata & {
        importedClass?: ImportedClass;
      })[] = [],
    cancelledOccurrences = [];
  const warnings: string[] = [];
  const budget = { remaining: 10000 };
  for (const event of normalizePortalClasses(events, catalog)) {
    if (event.ics) {
      try {
        const expanded = expandIcs(
          event,
          from,
          to,
          event.timezone ?? 'Asia/Ho_Chi_Minh',
          budget,
        );
        if (items.length + expanded.length > 5000)
          throw new Error(
            'Vượt giới hạn 5.000 lần diễn ra trong khoảng đang xem. Hãy chọn khoảng ngắn hơn.',
          );
        for (const value of expanded) {
          const startsAt = DateTime.fromISO(`${value.date}T${value.start}`, {
            zone: value.timezone,
          })
            .toUTC()
            .toISO()!;
          const endsAt = DateTime.fromISO(
            `${value.endDate ?? value.date}T${value.end}`,
            { zone: value.timezone },
          )
            .toUTC()
            .toISO()!;
          items.push({
            ...value,
            seriesId: event.id,
            occurrenceDate: value.date,
            weekdays: [],
            recurrenceEnd: null,
            timezone: value.timezone ?? 'Asia/Ho_Chi_Minh',
            description: value.description ?? '',
            startsAt,
            endsAt,
            modified: !!event.ics.overrides?.[value.recurrenceKey!],
            importedClass: value.portalClass
              ? {
                  importId: event.ics.sourceId,
                  ...value.portalClass,
                  periods:
                    value.description === event.description
                      ? value.portalClass.periods
                      : [],
                  start: value.portalClass.sourceStart,
                  end: value.portalClass.sourceEnd,
                  parentClassCode: null,
                  sourceDate: event.date,
                  startDate: event.date,
                  endDate: event.date,
                }
              : undefined,
          });
        }
      } catch (error) {
        warnings.push(
          `${event.title}: ${error instanceof Error ? error.message : 'Không thể mở rộng lịch lặp.'}`,
        );
      }
      continue;
    }
    const source = calendarSource(event);
    const metadata = event.importedClass;
    const groups = plans.flatMap((p) =>
      (p.confirmationSummary?.groups ?? [])
        .filter(
          (g) =>
            (event.registrationPlanIds ?? [event.registrationPlanId]).includes(
              p.id,
            ) && g.codes.includes(metadata?.code ?? ''),
        )
        .map((g) => ({
          ...g,
          planId: p.id,
          planTitle: p.title ?? p.name ?? '',
        })),
    );
    const importedClass = importedMetadata(metadata, groups, event);
    const durationDays = event.endDate
      ? Math.max(
          0,
          Math.round(
            DateTime.fromISO(event.endDate).diff(
              DateTime.fromISO(event.date),
              'days',
            ).days,
          ),
        )
      : 0;
    for (const occurrence of expand(
      source,
      durationDays ? shiftDate(from, -durationDays) : from,
      to,
    )) {
      const endDate = shiftDate(occurrence.date, durationDays);
      if (
        endDate < from ||
        (endDate === from &&
          occurrence.end === '00:00' &&
          occurrence.date < from)
      )
        continue;
      items.push({
        ...event,
        ...occurrence,
        endDate,
        endsAt: DateTime.fromISO(
          `${endDate}T${event.kind === 'deadline' ? occurrence.start : occurrence.end}`,
          { zone: source.timezone },
        )
          .toUTC()
          .toISO()!,
        importedClass,
      });
    }
    for (const exception of source.exceptions) {
      const day = exception.date.toISOString().slice(0, 10);
      if (
        !exception.cancelled ||
        day < from ||
        day > to ||
        !occurs(source, day)
      )
        continue;
      const occurrence = expand(
        {
          ...source,
          exceptions: source.exceptions.filter((e) => e !== exception),
        },
        day,
        day,
      )[0];
      if (occurrence)
        cancelledOccurrences.push({ ...occurrence, importedClass });
    }
  }
  const visible = items.filter(
    (item) =>
      !item.ics?.linkedEventIds?.some((id) =>
        items.some(
          (other) =>
            (other.seriesId === id || other.id === id) &&
            other.startsAt === item.startsAt &&
            other.endsAt === item.endsAt,
        ),
      ),
  );
  visible.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const conflicts = [];
  for (let i = 0; i < visible.length; i++)
    for (let j = i + 1; j < visible.length; j++) {
      if (visible[j]!.startsAt >= visible[i]!.endsAt) break;
      if (
        visible[i]!.kind !== 'deadline' &&
        visible[j]!.kind !== 'deadline' &&
        overlaps(visible[i]!, visible[j]!)
      )
        conflicts.push({ first: visible[i]!.id, second: visible[j]!.id });
    }
  return { items: visible, cancelledOccurrences, conflicts, warnings };
}
function importedMetadata(
  metadata: LocalEvent['importedClass'],
  groups: {
    id: string;
    importId: string;
    parentClassCode: string;
    codes: string[];
    active: boolean;
    calendarSeries: number;
    missingSeries?: number;
    planId: string;
    planTitle: string;
  }[],
  event: LocalEvent,
) {
  return metadata
    ? {
        importId: metadata.importId ?? '',
        code: metadata.code,
        courseCode: metadata.courseCode ?? '',
        name: metadata.name ?? '',
        component: metadata.component ?? 'other',
        parentClassCode: metadata.parentClassCode ?? null,
        format: metadata.format ?? '',
        lecturer: metadata.lecturer ?? '',
        periods: metadata.periods ?? [],
        start: metadata.start ?? event.start,
        end: metadata.end ?? event.end,
        sourceDate: metadata.sourceDate ?? event.date,
        startDate: metadata.startDate ?? event.date,
        endDate: metadata.endDate ?? event.date,
        confirmation: {
          state: groups.length ? ('confirmed' as const) : ('retained' as const),
          groups,
        },
      }
    : undefined;
}
