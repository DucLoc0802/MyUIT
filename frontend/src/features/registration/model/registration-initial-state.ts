import type { CalendarEvent } from '@/domain/calendar/calendar-event.types.ts';
import { Draft } from '@/features/registration/model/plans-view.model';
import { api } from '@/lib/api';
import { shiftDate } from '@/domain/learning-goals/goals';
import {
  type PlannerImport,
  type SavedPlan,
} from '@/domain/registration-plans/registration-planner';
export async function loadRegistrationInitialState(
  today: string,
  storageKey: string,
  activePlanKey: string,
) {
  const [latest, saved, events] = await Promise.all([
    api<PlannerImport | null>('/timetable-imports/latest'),
    api<SavedPlan[]>('/registration-plans'),
    api<{ items: CalendarEvent[] }>(
      `/events?from=${shiftDate(today, -6)}&to=${shiftDate(today, 180)}`,
    ),
  ]);
  let restored: Draft | null = null;
  if (storageKey)
    try {
      const value: unknown = JSON.parse(
        sessionStorage.getItem(storageKey) ?? 'null',
      );
      if (
        value &&
        typeof value === 'object' &&
        'source' in value &&
        ['imported', 'calendar'].includes(String(value.source)) &&
        'codes' in value &&
        Array.isArray(value.codes) &&
        value.codes.every((c) => typeof c === 'string') &&
        'title' in value &&
        typeof value.title === 'string'
      )
        restored = value as Draft;
    } catch {
      /* Malformed browser storage never replaces API data. */
    }
  if (!restored)
    try {
      const activeId = localStorage.getItem(activePlanKey);
      const plan = saved.find((p) => p.id === activeId);
      if (plan)
        restored = {
          source: plan.source === 'imported' ? 'imported' : 'calendar',
          importId: plan.importId,
          codes: plan.sections.flatMap((s) =>
            s.code ? [s.code] : s.id ? [s.id] : [],
          ),
          title: plan.title,
          planId: plan.id,
          saved: true,
        };
    } catch {
      /* Saved plans remain available through the plan picker. */
    }
  const data =
    restored?.source === 'imported' &&
    restored.importId &&
    restored.importId !== latest?.id
      ? await api<PlannerImport>(`/timetable-imports/${restored.importId}`)
      : latest;
  return { data, saved, events, restored };
}
