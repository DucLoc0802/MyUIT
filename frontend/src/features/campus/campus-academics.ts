import { DateTime } from 'luxon';
import type { CalendarEvent } from '../../domain/calendar/calendar-event.types.ts';
import { eventInstant, eventKind } from '../../domain/calendar/calendar-model.ts';

/** Input must be expanded API occurrences, never registration-plan previews. */
export function campusTeaching(events: CalendarEvent[], now: number, zone: string) {
  const day = DateTime.fromMillis(now, { zone }).toISODate();
  const teaching = events
    .filter((e) => eventKind(e) === 'teaching')
    .map((event) => ({
      event,
      start: eventInstant({ ...event, timezone: event.timezone ?? zone }),
      end: DateTime.fromISO(`${event.endDate ?? event.date}T${event.end}`, {
        zone: event.timezone ?? zone,
      }).toMillis(),
    }))
    .filter((e) => Number.isFinite(e.start) && Number.isFinite(e.end))
    .sort((a, b) => a.start - b.start || a.event.id.localeCompare(b.event.id));
  const today = teaching.filter(
    (e) => DateTime.fromMillis(e.start, { zone }).toISODate() === day,
  );
  const next =
    teaching.find((e) => e.start <= now && e.end > now) ??
    teaching.find((e) => e.start > now);
  return { today, remaining: today.filter((e) => e.end > now), next };
}
