'use client';
import { useEffect, useMemo, useState } from 'react';
import { DateTime } from 'luxon';
import type { CalendarEvent } from '@/domain/calendar/calendar-event.types';
import { api } from '@/lib/api';
import { subscribeLocalData } from '@/local-db/database';
import { TimetableRepository } from '@/local-db/repositories/timetable.repository';
import { useApp } from '@/shell/app-shell/app-provider';
import { useModuleSearchParams } from '@/shell/glass-workspace/glass-context';
import { useCalendarClock } from '@/shell/time/use-calendar-clock';
import { useCampusLocations } from '../hooks/use-campus-locations';
import { campusDay } from './campus-day.model';

export function useCampusDay() {
  const { user, today: appToday } = useApp();
  const zone = user?.timezone ?? 'Asia/Ho_Chi_Minh';
  const now = useCalendarClock();
  const today = now
    ? DateTime.fromMillis(now, { zone }).toISODate()!
    : appToday;
  const query = useModuleSearchParams();
  const requested = query.get('date');
  const [chosen, setChosen] = useState<{
    query: string | null;
    date: string;
  } | null>(null);
  const date =
    (chosen?.query === requested ? chosen.date : null) ??
    (requested &&
    /^\d{4}-\d{2}-\d{2}$/.test(requested) &&
    DateTime.fromISO(requested).isValid
      ? requested
      : today);
  const [attempt, setAttempt] = useState(0);
  const key = `${date}|${zone}|${attempt}`;
  const [loaded, setLoaded] = useState({
    key: '',
    items: [] as CalendarEvent[],
    warnings: [] as string[],
    hasImported: false,
    error: '',
  });
  const locations = useCampusLocations();
  useEffect(() => {
    let active = true,
      generation = 0;
    async function load() {
      const request = ++generation;
      try {
        const day = DateTime.fromISO(date, { zone });
        const [result, raw] = await Promise.all([
          api<{ items: CalendarEvent[]; warnings?: string[] }>(
            `/events?from=${day.minus({ days: 1 }).toISODate()}&to=${day.plus({ days: 1 }).toISODate()}`,
          ),
          TimetableRepository.getAllRawEvents(),
        ]);
        if (active && request === generation)
          setLoaded({
            key,
            items: result.items,
            warnings: result.warnings ?? [],
            hasImported: raw.some((e) => !!e.ics || !!e.importedClass),
            error: '',
          });
      } catch (error) {
        if (active && request === generation)
          setLoaded({
            key,
            items: [],
            warnings: [],
            hasImported: false,
            error:
              error instanceof Error
                ? error.message
                : 'Chưa đọc được lịch trong ngày.',
          });
      }
    }
    void load();
    const unsubscribe = subscribeLocalData((change) => {
      if (
        ['events', 'timetable_imports', 'registration_plans'].includes(
          change.store,
        )
      )
        void load();
    });
    return () => {
      active = false;
      generation++;
      unsubscribe();
    };
  }, [date, zone, key]);
  const model = useMemo(
    () =>
      campusDay(
        loaded.key === key ? loaded.items : [],
        date,
        zone,
        now,
        locations.rooms,
      ),
    [loaded, key, date, zone, now, locations.rooms],
  );
  return {
    ...loaded,
    model,
    date,
    today,
    zone,
    now,
    locations,
    loading: loaded.key !== key,
    setDate: (value: string) => {
      if (/^\d{4}-\d{2}-\d{2}$/.test(value) && DateTime.fromISO(value).isValid)
        setChosen({ query: requested, date: value });
    },
    retry: () => setAttempt((n) => n + 1),
  };
}
