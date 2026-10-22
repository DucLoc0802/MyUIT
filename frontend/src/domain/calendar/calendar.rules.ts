// Frontend-owned copy of verified legacy pure rules; backend originals are unchanged.
import { DateTime } from 'luxon';
import { iso, shift } from '../common/dates.ts';
export interface ScheduledEvent {
  id: string;
  title: string;
  date: Date;
  start: string;
  end: string;
  timezone: string;
  category: string;
  location: string;
  description: string;
  weekdays: number[];
  recurrenceEnd: Date | null;
  exceptions: {
    date: Date;
    cancelled: boolean;
    title: string | null;
    start: string | null;
    end: string | null;
    location: string | null;
  }[];
}
export interface Occurrence {
  id: string;
  seriesId: string;
  occurrenceDate: string;
  date: string;
  title: string;
  start: string;
  end: string;
  timezone: string;
  category: string;
  location: string;
  description: string;
  weekdays: number[];
  recurrenceEnd: string | null;
  startsAt: string;
  endsAt: string;
  modified: boolean;
}
export function occurs(
  event: Pick<ScheduledEvent, 'date' | 'recurrenceEnd' | 'weekdays'>,
  date: string,
) {
  if (date < iso(event.date)) return false;
  if (!event.weekdays.length) return date === iso(event.date);
  return (
    !!event.recurrenceEnd &&
    date <= iso(event.recurrenceEnd) &&
    event.weekdays.includes(DateTime.fromISO(date, { zone: 'UTC' }).weekday)
  );
}
export function expand(
  event: ScheduledEvent,
  from: string,
  to: string,
): Occurrence[] {
  const values: Occurrence[] = [];
  for (let date = from; date <= to; date = shift(date, 1)) {
    if (!occurs(event, date)) continue;
    const exception = event.exceptions.find((e) => iso(e.date) === date);
    if (exception?.cancelled) continue;
    const start = exception?.start ?? event.start;
    const end = exception?.end ?? event.end;
    const begins = DateTime.fromISO(`${date}T${start}`, {
      zone: event.timezone,
    });
    const ends = DateTime.fromISO(`${date}T${end}`, { zone: event.timezone });
    values.push({
      id: event.weekdays.length ? `${event.id}@${date}` : event.id,
      seriesId: event.id,
      occurrenceDate: date,
      date,
      title: exception?.title ?? event.title,
      start,
      end,
      timezone: event.timezone,
      category: event.category,
      location: exception?.location ?? event.location,
      description: event.description,
      weekdays: event.weekdays,
      recurrenceEnd: event.recurrenceEnd ? iso(event.recurrenceEnd) : null,
      startsAt: begins.toUTC().toISO()!,
      endsAt: ends.toUTC().toISO()!,
      modified: !!exception,
    });
  }
  return values;
}
export function overlaps(
  a: { startsAt: string; endsAt: string },
  b: { startsAt: string; endsAt: string },
) {
  return (
    Date.parse(a.startsAt) < Date.parse(b.endsAt) &&
    Date.parse(b.startsAt) < Date.parse(a.endsAt)
  );
}
