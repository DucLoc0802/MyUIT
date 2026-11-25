import type { CalendarEvent } from '../calendar/calendar-event.types.ts';

export const EVENING_START = '18:00';
export function isEvening(event: Pick<CalendarEvent, 'start' | 'end'>) {
  // The existing API requires timed, same-day intervals. A crossing event belongs
  // wholly to evening so no occurrence is duplicated or given a fabricated time.
  return event.start >= EVENING_START || event.end > EVENING_START;
}
export function eveningDays(events: CalendarEvent[], days: string[]) {
  return days.map((date) => {
    const all = events
      .filter((event) => event.date === date && isEvening(event))
      .toSorted(
        (a, b) =>
          a.start.localeCompare(b.start) ||
          a.end.localeCompare(b.end) ||
          a.id.localeCompare(b.id),
      );
    return { date, visible: all.slice(0, 2), remaining: all.slice(2), all };
  });
}
