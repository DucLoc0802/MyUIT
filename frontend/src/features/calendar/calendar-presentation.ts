import type { CalendarEvent } from '../../domain/calendar/calendar-event.types.ts';

export const calendarEventTitle = (event: CalendarEvent) =>
  event.importedClass?.name || event.title;
