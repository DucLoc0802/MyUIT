'use client';
import { useApp } from '@/shell/app-shell/app-provider';
import { useModuleSearchParams } from '@/shell/glass-workspace/glass-context';
import type { CalendarEvent } from '@/domain/calendar/calendar-event.types.ts';
import { Series } from '@/features/calendar/model/calendar-view.model';
import { inferPeriods } from '@/domain/timetable/academic-periods';
import { api } from '@/lib/api';
import { eventKind } from '@/domain/calendar/calendar-model';
import { shiftDate } from '@/domain/learning-goals/goals';
import type { LifecycleTarget } from '@/domain/registration-plans/registration-lifecycle';
import { useEffect, useState } from 'react';
import { useMobileCalendar } from './use-mobile-calendar';
export function useCalendarWorkspace() {
  const {
    today,
    events,
    mode,
    loadEvents,
    eventsLoading,
    eventsError,
    eventsWarnings,
    eventConflicts,
    user,
    busy,
    reload,
    notify,
    cancelledEvents,
  } = useApp();
  const query = useModuleSearchParams();
  const queryDate = query.get('date');
  const initialDate =
    queryDate &&
    /^\d{4}-\d{2}-\d{2}$/.test(queryDate) &&
    Number.isFinite(Date.parse(queryDate))
      ? queryDate
      : today;
  const [date, setDate] = useState(initialDate);
  const mobile = useMobileCalendar();
  const [chosenView, setView] = useState<'week' | 'day' | 'month' | null>(null);
  const view = chosenView ?? (queryDate || mobile ? 'day' : 'week');
  const [tab, setTab] = useState<'teaching' | 'activity'>(
    query.get('view') === 'activity' ? 'activity' : 'teaching',
  );
  const [icsOpen, setIcsOpen] = useState(query.get('import') === 'ics');
  const [activity, setActivity] = useState<{
    event: CalendarEvent;
    existing: boolean;
  } | null>(null);
  const [requestedDismissed, setRequestedDismissed] = useState(false);
  const queryKey = query.toString();
  const [previousQuery, setPreviousQuery] = useState(queryKey);
  if (previousQuery !== queryKey) {
    if (query.get('import') === 'ics') setIcsOpen(true);
    setPreviousQuery(queryKey);
    setDate(initialDate);
    setTab(query.get('view') === 'activity' ? 'activity' : 'teaching');
    setRequestedDismissed(false);
  }
  const requestedEvent = !requestedDismissed
    ? events.find((e) => e.id === query.get('event'))
    : undefined;
  const activeActivity =
    activity ??
    (requestedEvent ? { event: requestedEvent, existing: true } : null);
  function addActivity(day = date) {
    setActivity({
      existing: false,
      event: {
        id: crypto.randomUUID(),
        title: '',
        date: day,
        start: '09:00',
        end: '10:00',
        location: '',
        category: 'personal',
        kind: 'personal',
      },
    });
  }
  function selectEvent(event: CalendarEvent) {
    if (eventKind(event) !== 'teaching' || event.ics)
      setActivity({ event, existing: true });
    else setSelected(event);
  }
  const teaching = events.filter((e) => eventKind(e) === 'teaching');
  const activities = events.filter((e) => eventKind(e) !== 'teaching');
  const outsidePeriods = teaching.filter(
    (e) =>
      !e.importedClass?.periods?.length &&
      (!inferPeriods(e.start, e.end).length ||
        (e.endDate && e.endDate !== e.date)),
  );
  const [draft, setDraft] = useState<CalendarEvent | null>(null);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<CalendarEvent | null>(null);
  const [series, setSeries] = useState<Series | null>(null);
  const [working, setWorking] = useState(false);
  const [lifecycleTarget, setLifecycleTarget] =
      useState<LifecycleTarget | null>(null),
    [cancelTarget, setCancelTarget] = useState<CalendarEvent | null>(null);
  const base = new Date(`${date}T12:00:00Z`);
  const monthStart = date.slice(0, 7) + '-01';
  const monthOffset = (new Date(`${monthStart}T12:00:00Z`).getUTCDay() + 6) % 7;
  const start =
    view === 'week'
      ? shiftDate(date, -((base.getUTCDay() + 6) % 7))
      : view === 'month'
        ? shiftDate(monthStart, -monthOffset)
        : date;
  const count =
    view === 'week'
      ? 7
      : view === 'day'
        ? 1
        : Math.ceil(
            (monthOffset +
              new Date(
                Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + 1, 0),
              ).getUTCDate()) /
              7,
          ) * 7;
  const days = Array.from({ length: count }, (_, i) => shiftDate(start, i));
  useEffect(() => {
    if (mode === 'api')
      loadEvents(start, shiftDate(start, count - 1)).catch(() => {});
  }, [mode, start, count, loadEvents]);
  function navigate(amount: number) {
    if (view === 'month') {
      const next = new Date(`${date}T12:00:00Z`);
      next.setUTCDate(1);
      next.setUTCMonth(next.getUTCMonth() + amount);
      setDate(next.toISOString().slice(0, 10));
    } else setDate(shiftDate(date, amount * (view === 'week' ? 7 : 1)));
  }
  function openEvent(event?: CalendarEvent) {
    setError('');
    setDraft(
      event
        ? { ...event, editOccurrence: !!event.weekdays?.length }
        : {
            id: crypto.randomUUID(),
            title: '',
            date,
            start: '07:30',
            end: '08:15',
            location: '',
            category: 'class',
          },
    );
  }
  async function loadSeries(event: CalendarEvent, edit: boolean) {
    setWorking(true);
    setError('');
    try {
      const raw = await api<Series>(`/events/${event.seriesId ?? event.id}`);
      const normalized = {
        ...raw,
        date: raw.date.slice(0, 10),
        recurrenceEnd: raw.recurrenceEnd?.slice(0, 10),
        editOccurrence: false,
      };
      setSelected(null);
      if (edit) {
        setDraft(normalized);
      } else setSeries(normalized);
    } catch (issue) {
      setError(
        issue instanceof Error ? issue.message : 'Không thể tải chuỗi lặp.',
      );
    } finally {
      setWorking(false);
    }
  }
  function createAt(day: string, time: string, suggestedEnd?: string) {
    openEvent();
    const hour = Number(time.slice(0, 2));
    setDraft({
      id: crypto.randomUUID(),
      title: '',
      date: day,
      start: time,
      end:
        suggestedEnd ??
        (hour >= 23
          ? '23:59'
          : `${String(hour + 1).padStart(2, '0')}:${time.slice(3, 5)}`),
      location: '',
      category: 'class',
    });
  }
  const conflictIds =
    mode === 'api'
      ? eventConflicts.flatMap((c) => [c.first, c.second])
      : events
          .filter((a) =>
            events.some(
              (b) =>
                b.id !== a.id &&
                b.date === a.date &&
                a.start < b.end &&
                b.start < a.end,
            ),
          )
          .map((e) => e.id);
  const existing =
    !!draft && events.some((e) => e.id === draft.id || e.seriesId === draft.id);

  return {
    tab,
    openEvent,
    addActivity,
    setTab,
    setIcsOpen,
    mode,
    setDate,
    today,
    navigate,
    view,
    start,
    date,
    setView,
    user,
    eventsError,
    loadEvents,
    count,
    eventsLoading,
    eventsWarnings,
    conflictIds,
    eventConflicts,
    events,
    teaching,
    activities,
    days,
    selectEvent,
    outsidePeriods,
    createAt,
    setError,
    icsOpen,
    activeActivity,
    setActivity,
    setRequestedDismissed,
    cancelledEvents,
    working,
    setWorking,
    notify,
    reload,
    error,
    selected,
    draft,
    series,
    cancelTarget,
    setSelected,
    setCancelTarget,
    setLifecycleTarget,
    loadSeries,
    setSeries,
    lifecycleTarget,
    busy,
    setDraft,
    existing,
  };
}
export type CalendarWorkspaceState = ReturnType<typeof useCalendarWorkspace>;
