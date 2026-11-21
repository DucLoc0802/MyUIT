import { DateTime } from 'luxon';
import type { CalendarEvent } from '../../../domain/calendar/calendar-event.types.ts';
import {
  eventInstant,
  eventKind,
} from '../../../domain/calendar/calendar-model.ts';
import { campusRoom, type CampusRoom } from '../campus-locations.ts';

export function campusDay(
  events: CalendarEvent[],
  date: string,
  zone: string,
  now: number,
  rooms: CampusRoom[],
) {
  const day = DateTime.fromISO(date, { zone }).startOf('day');
  if (!day.isValid)
    return { rows: [], classes: [], active: [], next: undefined, journey: [] };
  const rows = events
    .map((event) => {
      const start = event.startsAt
        ? DateTime.fromISO(event.startsAt).toMillis()
        : eventInstant({ ...event, timezone: event.timezone ?? zone });
      const end = event.endsAt
        ? DateTime.fromISO(event.endsAt).toMillis()
        : DateTime.fromISO(`${event.endDate ?? event.date}T${event.end}`, {
            zone: event.timezone ?? zone,
          }).toMillis();
      return {
        event,
        start,
        end,
        kind: eventKind(event),
        room: campusRoom(event.location ?? '', rooms),
        overlaps: [] as string[],
      };
    })
    .filter(
      (row) =>
        Number.isFinite(row.start) &&
        Number.isFinite(row.end) &&
        (row.kind === 'deadline' || row.end <= row.start
          ? row.start >= day.toMillis() &&
            row.start < day.plus({ days: 1 }).toMillis()
          : row.start < day.plus({ days: 1 }).toMillis() &&
            row.end > day.toMillis()),
    )
    .sort(
      (a, b) =>
        a.start - b.start ||
        a.end - b.end ||
        a.event.id.localeCompare(b.event.id),
    );
  for (let i = 0; i < rows.length; i++)
    for (let j = i + 1; j < rows.length; j++) {
      const a = rows[i]!,
        b = rows[j]!;
      if (
        a.kind !== 'deadline' &&
        b.kind !== 'deadline' &&
        !a.event.allDay &&
        !b.event.allDay &&
        a.start < b.end &&
        b.start < a.end
      ) {
        a.overlaps.push(b.event.id);
        b.overlaps.push(a.event.id);
      }
    }
  const classes = rows.filter((r) => r.kind === 'teaching');
  const active = classes.filter(
    (r) => !r.event.allDay && r.start <= now && r.end > now,
  );
  const next = classes.find((r) => !r.event.allDay && r.start > now);
  const journey: {
    room: CampusRoom;
    sessions: typeof rows;
    firstIndex: number;
    lastIndex: number;
    end: number;
    canRouteFromPrevious: boolean;
  }[] = [];
  rows.forEach((row, index) => {
    // Deadlines are reminders; all-day events have no timed journey position.
    if (!row.room || row.kind === 'deadline' || row.event.allDay) return;
    const previous = journey.at(-1);
    if (
      previous &&
      previous.room.id === row.room.id &&
      previous.lastIndex === index - 1
    ) {
      previous.sessions.push(row);
      previous.lastIndex = index;
      previous.end = Math.max(previous.end, row.end);
    } else
      journey.push({
        room: row.room,
        sessions: [row],
        firstIndex: index,
        lastIndex: index,
        end: row.end,
        canRouteFromPrevious:
          !!previous &&
          previous.lastIndex === index - 1 &&
          previous.end <= row.start,
      });
  });
  return { rows, classes, active, next, journey };
}
export type CampusDayModel = ReturnType<typeof campusDay>;
