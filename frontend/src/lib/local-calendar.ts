import {
  expand,
  occurs,
  overlaps,
  type ScheduledEvent,
} from '../domain/calendar/calendar.rules.ts';
import { dateOnly, range } from '../domain/common/dates.ts';
import type { LocalEvent, LocalRegistrationPlan } from './local-db/types.ts';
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
) {
  range(from, to, 367);
  const items = [],
    cancelledOccurrences = [];
  for (const event of events) {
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
    const importedClass = metadata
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
            state: groups.length
              ? ('confirmed' as const)
              : ('retained' as const),
            groups,
          },
        }
      : undefined;
    for (const occurrence of expand(source, from, to))
      items.push({ ...occurrence, importedClass });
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
  items.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const conflicts = [];
  for (let i = 0; i < items.length; i++)
    for (let j = i + 1; j < items.length; j++) {
      if (items[j]!.startsAt >= items[i]!.endsAt) break;
      if (overlaps(items[i]!, items[j]!))
        conflicts.push({ first: items[i]!.id, second: items[j]!.id });
    }
  return { items, cancelledOccurrences, conflicts };
}
