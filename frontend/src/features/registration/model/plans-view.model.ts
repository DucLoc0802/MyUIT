import type { CalendarEvent } from '@/domain/calendar/calendar-event.types.ts';
import {
  type PlannerSection,
  type SavedPlan,
} from '@/domain/registration-plans/registration-planner';
export interface Draft {
  saved?: boolean;
  source: 'imported' | 'calendar';
  importId?: string;
  codes: string[];
  title: string;
  planId: string | null;
}

export function manualSections(
  events: CalendarEvent[],
  plan: SavedPlan | undefined,
): PlannerSection[] {
  const rows = new Map(
    events.map((e) => [e.seriesId ?? e.id, { ...e, id: e.seriesId ?? e.id }]),
  );
  for (const s of plan?.source === 'imported' ? [] : (plan?.sections ?? []))
    if (s.id && !rows.has(s.id))
      rows.set(s.id, {
        id: s.id,
        title: s.title,
        date: s.date ?? '',
        start: s.start ?? '',
        end: s.end ?? '',
        location: s.location ?? '',
        category: 'class',
      });
  return [...rows.values()].map((e) => ({
    code: e.id,
    courseCode: e.id,
    name: e.title,
    format: 'manual',
    theoryCode: '',
    lecturer: '',
    credits: '',
    semester: '',
    academicYear: '',
    startDate: e.date,
    endDate: e.recurrenceEnd ?? e.date,
    weekInterval: 1,
    scheduleStatus: 'fixed',
    meetings: [
      {
        weekday: 0,
        start: e.start,
        end: e.end,
        location: e.location,
        periods: [],
      },
    ],
    issues: [],
  }));
}
