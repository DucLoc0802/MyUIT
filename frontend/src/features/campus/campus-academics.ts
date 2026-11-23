import { DateTime } from 'luxon';
import type { CalendarEvent } from '../../domain/calendar/calendar-event.types.ts';
import {
  eventInstant,
  eventKind,
} from '../../domain/calendar/calendar-model.ts';

/** Input must be expanded API occurrences, never registration-plan previews. */
export function campusTeaching(
  events: CalendarEvent[],
  now: number,
  zone: string,
) {
  const day = DateTime.fromMillis(now, { zone }).startOf('day');
  const teaching = events
    .filter((e) => eventKind(e) === 'teaching')
    .map((event) => ({
      event,
      start: event.startsAt
        ? DateTime.fromISO(event.startsAt).toMillis()
        : eventInstant({ ...event, timezone: event.timezone ?? zone }),
      end: event.endsAt
        ? DateTime.fromISO(event.endsAt).toMillis()
        : DateTime.fromISO(`${event.endDate ?? event.date}T${event.end}`, {
            zone: event.timezone ?? zone,
          }).toMillis(),
    }))
    .filter((e) => Number.isFinite(e.start) && Number.isFinite(e.end))
    .sort((a, b) => a.start - b.start || a.event.id.localeCompare(b.event.id));
  const today = teaching.filter(
    (e) => e.start < day.plus({ days: 1 }).toMillis() && e.end > day.toMillis(),
  );
  const active = teaching.filter(
    (e) =>
      !e.event.allDay && !e.event.endUnknown && e.start <= now && e.end > now,
  );
  const upcoming = teaching.find((e) => e.start > now);
  const next = active[0] ?? upcoming;
  return {
    today,
    remaining: today.filter((e) => e.end > now),
    next,
    active,
    upcoming,
  };
}
