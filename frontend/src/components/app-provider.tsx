'use client';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  useRef,
  type ReactNode,
} from 'react';
import {
  createDemoEvents,
  createDemoGoals,
  type DemoEvent,
} from '@/demo/fixtures';
import {
  localDate,
  setEntry,
  shiftDate,
  transitionDemoGoal,
  completionDate,
  type Goal,
  type DailyEntry,
} from '@/lib/goals';
import { api } from '@/lib/api';
import { ProfileRepository } from '@/lib/local-db/repositories/profile.repository';
import { subscribeLocalData } from '@/lib/local-db/database';
import { StorageRecovery } from './storage-recovery';
import {
  defaultPreferences,
  type Preferences,
} from '../domain/academic/semester-plan.rules.ts';
export interface LocalWorkspaceProfile {
  id: string;
  email: string;
  displayName: string;
  timezone: string;
  academicProfile: boolean;
}
interface AppState {
  preferences: Preferences;
  setDemoPreferences: (preferences: Preferences) => void;
  today: string;
  goals: Goal[];
  events: DemoEvent[];
  cancelledEvents: DemoEvent[];
  eventsLoading: boolean;
  eventsError: string;
  eventsWarnings: string[];
  eventConflicts: { first: string; second: string }[];
  displayName: string;
  academicProfile: boolean;
  notice: string;
  error: string;
  busy: boolean;
  mode: 'demo' | 'api';
  user: LocalWorkspaceProfile | null;
  notify: (message: string) => void;
  saveGoal: (goal: Goal, statusChanged?: boolean) => Promise<boolean>;
  changeGoalStatus: (
    id: string,
    status: 'active' | 'completed',
  ) => Promise<boolean>;
  deleteGoal: (id: string) => Promise<boolean>;
  updateEntry: (
    id: string,
    date: string,
    update: Partial<Omit<DailyEntry, 'date'>>,
  ) => Promise<boolean>;
  saveEvent: (event: DemoEvent) => Promise<boolean>;
  deleteEvent: (id: string) => Promise<boolean>;
  saveSettings: (name: string, academic: boolean) => Promise<boolean>;
  resetDemo: () => void;
  reload: () => Promise<void>;
  loadEvents: (from: string, to: string) => Promise<void>;
}
const Context = createContext<AppState | null>(null);
// Keep the established component mode contract; all active data is local.
const localMode = (): AppState['mode'] => 'api';
const mode = localMode();
async function fetchWorkspace(from: string, to: string) {
  const profile = await ProfileRepository.getProfile();
  const [goals, events, workspace] = await Promise.all([
    api<Goal[]>('/goals'),
    api<{
      items: DemoEvent[];
      cancelledOccurrences?: DemoEvent[];
      conflicts: { first: string; second: string }[];
      warnings?: string[];
    }>(`/events?from=${from}&to=${to}`),
    api<{ preferences: Preferences }>('/users/me/workspace'),
  ]);
  return {
    profile,
    preferences: workspace.preferences,
    goals,
    events: events.items,
    cancelledEvents: events.cancelledOccurrences ?? [],
    conflicts: events.conflicts,
    warnings: events.warnings ?? [],
  };
}
export function AppProvider({
  today: initialToday,
  children,
}: {
  today: string;
  children: ReactNode;
}) {
  const [user, setUser] = useState<LocalWorkspaceProfile | null>(null);
  const [ready, setReady] = useState(mode === 'demo');
  const [today, setToday] = useState(initialToday);
  const [goals, setGoals] = useState<Goal[]>(() =>
    mode === 'demo' ? createDemoGoals(initialToday) : [],
  );
  const [events, setEvents] = useState<DemoEvent[]>(() =>
    mode === 'demo' ? createDemoEvents(initialToday) : [],
  );
  const [cancelledEvents, setCancelledEvents] = useState<DemoEvent[]>([]);
  const [displayName, setDisplayName] = useState(
    mode === 'demo' ? 'Minh Anh' : '',
  );
  const [academicProfile, setAcademicProfile] = useState(false);
  const [preferences, setPreferences] = useState(defaultPreferences);
  useEffect(() => {
    document.documentElement.dataset.reducedMotion = String(
      preferences.reducedMotion,
    );
  }, [preferences.reducedMotion]);
  const [notice, setNotice] = useState('');
  const [eventsLoading, setEventsLoading] = useState(false);
  const [eventsError, setEventsError] = useState('');
  const [eventsWarnings, setEventsWarnings] = useState<string[]>([]);
  const [eventConflicts, setEventConflicts] = useState<
    { first: string; second: string }[]
  >([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const workspaceGeneration = useRef(0);
  const eventRequest = useRef(0);
  const eventRange = useRef({
    from: shiftDate(initialToday, -31),
    to: shiftDate(initialToday, 62),
  });
  const loadEvents = useCallback(async (from: string, to: string) => {
    if (mode === 'api') {
      const generation = workspaceGeneration.current;
      const request = ++eventRequest.current;
      eventRange.current = { from, to };
      setEventsLoading(true);
      setEventsError('');
      try {
        const result = await api<{
          items: DemoEvent[];
          cancelledOccurrences?: DemoEvent[];
          conflicts: { first: string; second: string }[];
          warnings?: string[];
        }>(`/events?from=${from}&to=${to}`);
        if (
          generation === workspaceGeneration.current &&
          request === eventRequest.current
        ) {
          setEvents(result.items);
          setCancelledEvents(result.cancelledOccurrences ?? []);
          setEventConflicts(result.conflicts);
          setEventsWarnings(result.warnings ?? []);
        }
      } catch (issue) {
        if (
          generation === workspaceGeneration.current &&
          request === eventRequest.current
        )
          setEventsError(
            issue instanceof Error ? issue.message : 'Không thể tải lịch.',
          );
        throw issue;
      } finally {
        if (request === eventRequest.current) setEventsLoading(false);
      }
    }
  }, []);
  const applyWorkspace = useCallback(
    (data: Awaited<ReturnType<typeof fetchWorkspace>>) => {
      setUser({
        id: data.profile.id,
        email: '',
        displayName: data.profile.displayName,
        timezone: data.profile.timezone,
        academicProfile: !!data.profile.curriculumId,
      });
      setDisplayName(data.profile.displayName);
      setAcademicProfile(!!data.profile.curriculumId);
      setPreferences(data.preferences);
      setToday(localDate(new Date(), data.profile.timezone));
      setGoals(data.goals);
      setEvents(data.events);
      setCancelledEvents(data.cancelledEvents);
      setEventConflicts(data.conflicts);
      setEventsWarnings(data.warnings);
      setEventsError('');
    },
    [],
  );
  const reload = useCallback(async () => {
    if (mode === 'demo') return;
    const generation = ++workspaceGeneration.current;
    const data = await fetchWorkspace(
      eventRange.current.from,
      eventRange.current.to,
    );
    if (generation === workspaceGeneration.current) applyWorkspace(data);
  }, [applyWorkspace]);
  useEffect(() => {
    if (mode === 'demo') return;
    let active = true;
    const generation = workspaceGeneration.current;
    fetchWorkspace(eventRange.current.from, eventRange.current.to)
      .then((data) => {
        if (active && generation === workspaceGeneration.current)
          applyWorkspace(data);
      })
      .catch((issue: unknown) => {
        if (!active || generation !== workspaceGeneration.current) return;
        setError(
          issue instanceof Error
            ? issue.message
            : 'Không mở được dữ liệu cục bộ.',
        );
      })
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, [applyWorkspace]);
  useEffect(() => {
    const timer = setInterval(
      () => setToday(localDate(new Date(), user?.timezone)),
      60000,
    );
    return () => clearInterval(timer);
  }, [user?.timezone]);
  useEffect(() => {
    if (
      mode !== 'api' ||
      !user ||
      !goals.some(
        (goal) =>
          goal.statistics?.asOfDate !==
          (completionDate(goal, user.timezone) ?? today),
      )
    )
      return;
    let active = true;
    const generation = workspaceGeneration.current;
    api<Goal[]>('/goals')
      .then((result) => {
        if (active && generation === workspaceGeneration.current)
          setGoals(result);
      })
      .catch((issue: unknown) => {
        if (active)
          setError(
            issue instanceof Error
              ? issue.message
              : 'Không thể cập nhật thống kê.',
          );
      });
    return () => {
      active = false;
    };
  }, [today, user, goals]);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const stop = subscribeLocalData(() => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        void reload().catch((issue) =>
          setError(issue instanceof Error ? issue.message : String(issue)),
        );
      }, 40);
    });
    return () => {
      stop();
      clearTimeout(timer);
    };
  }, [reload]);
  async function mutate(task: () => Promise<void>, message: string) {
    if (busy) return false;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await task();
      setNotice(message);
      return true;
    } catch (issue) {
      setError(
        issue instanceof Error ? issue.message : 'Không thể lưu thay đổi.',
      );
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function saveGoal(goal: Goal, statusChanged = false) {
    return mutate(async () => {
      if (mode === 'demo') {
        setGoals((gs) => [...gs.filter((g) => g.id !== goal.id), goal]);
        return;
      }
      const exists = goals.some((g) => g.id === goal.id);
      const data = {
        title: goal.title,
        description: goal.description,
        startDate: goal.startDate,
        endDate: goal.endDate,
        reminder: goal.reminder,
        color: goal.color,
        ...(exists && statusChanged ? { status: goal.status } : {}),
      };
      const saved = await api<Goal>(
        exists ? `/goals/${goal.id}` : '/goals',
        exists ? 'PATCH' : 'POST',
        data,
      );
      setGoals((gs) => [...gs.filter((g) => g.id !== goal.id), saved]);
    }, 'Đã lưu mục tiêu.');
  }
  async function changeGoalStatus(id: string, status: 'active' | 'completed') {
    return mutate(
      async () => {
        if (mode === 'demo') {
          setGoals((gs) =>
            gs.map((g) => (g.id === id ? transitionDemoGoal(g, status) : g)),
          );
          return;
        }
        const saved = await api<Goal>(`/goals/${id}`, 'PATCH', { status });
        setGoals((gs) => gs.map((g) => (g.id === id ? saved : g)));
      },
      status === 'completed'
        ? 'Đã hoàn thành mục tiêu. Lịch sử học tập được giữ lại.'
        : 'Đã mở lại mục tiêu. Bạn có thể bật nhắc học trong Chỉnh sửa.',
    );
  }
  async function updateEntry(
    id: string,
    date: string,
    update: Partial<Omit<DailyEntry, 'date'>>,
  ) {
    return mutate(
      async () => {
        if (mode === 'demo') {
          setGoals((gs) =>
            gs.map((g) => (g.id === id ? setEntry(g, date, update, today) : g)),
          );
          return;
        }
        if (update.checkedIn !== undefined)
          await api(
            `/goals/${id}/checkins/${date}`,
            update.checkedIn ? 'PUT' : 'DELETE',
          );
        const { note, rating } = update;
        if (note !== undefined || rating !== undefined)
          await api(`/goals/${id}/journal/${date}`, 'PATCH', {
            ...(note !== undefined ? { note } : {}),
            ...(rating !== undefined ? { rating } : {}),
          });
        const saved = await api<Goal>(`/goals/${id}`);
        setGoals((gs) => gs.map((g) => (g.id === id ? saved : g)));
      },
      update.checkedIn === false
        ? 'Đã bỏ điểm danh. Ghi chú vẫn được giữ lại.'
        : update.checkedIn === true
          ? 'Đã ghi nhận ngày học.'
          : 'Đã lưu ghi chú.',
    );
  }
  return (
    <Context.Provider
      value={{
        preferences,
        setDemoPreferences: setPreferences,
        today,
        goals,
        events,
        eventsLoading,
        cancelledEvents,
        eventsError,
        eventsWarnings,
        eventConflicts,
        displayName,
        academicProfile,
        notice,
        error,
        busy,
        mode,
        user,
        notify: setNotice,
        saveGoal,
        changeGoalStatus,
        updateEntry,
        reload,
        loadEvents,
        deleteGoal: (id) =>
          mutate(async () => {
            if (mode === 'api') await api(`/goals/${id}`, 'DELETE');
            setGoals((gs) => gs.filter((g) => g.id !== id));
          }, 'Đã xóa mục tiêu.'),
        saveEvent: (event) =>
          mutate(async () => {
            if (mode === 'demo') {
              setEvents((es) => [
                ...es.filter((e) => e.id !== event.id),
                event,
              ]);
              return;
            }
            const exists = events.some(
              (e) => e.id === event.id || e.seriesId === event.id,
            );
            const body = {
              title: event.title,
              date: event.date,
              start: event.start,
              end: event.end,
              location: event.location,
              category: event.category,
              description: event.description ?? '',
              weekdays: event.weekdays ?? [],
              recurrenceEnd: event.recurrenceEnd ?? null,
            };
            if (event.editOccurrence && event.seriesId)
              await api(
                `/events/${event.seriesId}/exceptions/${event.occurrenceDate}`,
                'PUT',
                {
                  title: event.title,
                  start: event.start,
                  end: event.end,
                  location: event.location,
                },
              );
            else
              await api(
                exists ? `/events/${event.id}` : '/events',
                exists ? 'PATCH' : 'POST',
                body,
              );
            // A refresh failure must not turn a successful POST into a retryable create.
            await loadEvents(
              eventRange.current.from,
              eventRange.current.to,
            ).catch(() => {});
          }, 'Đã lưu sự kiện.'),
        deleteEvent: (id) =>
          mutate(async () => {
            const event = events.find((e) => e.id === id);
            if (mode === 'api') {
              if (event?.seriesId && event.weekdays?.length)
                await api(
                  `/events/${event.seriesId}/exceptions/${event.occurrenceDate}`,
                  'PUT',
                  { cancelled: true },
                );
              else await api(`/events/${id}`, 'DELETE');
            }
            if (mode === 'api')
              await loadEvents(
                eventRange.current.from,
                eventRange.current.to,
              ).catch(() => {});
            else setEvents((es) => es.filter((e) => e.id !== id));
          }, 'Đã xóa lần diễn ra đã chọn.'),
        saveSettings: (name, academic) =>
          mutate(async () => {
            if (mode === 'api') {
              await api('/users/me', 'PATCH', { displayName: name });
              await reload();
            } else {
              setDisplayName(name);
              setAcademicProfile(academic);
            }
          }, 'Đã lưu cài đặt.'),
        resetDemo: () => {
          if (mode !== 'demo') return;
          setGoals(createDemoGoals(today));
          setEvents(createDemoEvents(today));
          setCancelledEvents([]);
          setDisplayName('Minh Anh');
          setAcademicProfile(false);
          setPreferences(defaultPreferences());
          setNotice('Đã khôi phục dữ liệu mẫu.');
        },
      }}
    >
      {error && (
        <div className="api-error" role="alert">
          {error}
          <button
            className="button secondary"
            onClick={() => {
              setError('');
            }}
          >
            Đóng thông báo
          </button>
        </div>
      )}
      {!ready && (
        <div
          className="data-loading-overlay"
          role="status"
          aria-label="Đang mở dữ liệu trên thiết bị"
        >
          <div className="empty-state">Đang mở dữ liệu trên thiết bị…</div>
        </div>
      )}
      {ready && !user ? (
        <StorageRecovery
          onReload={async () => {
            await reload();
            setError('');
          }}
          onError={setError}
        />
      ) : (
        children
      )}
      <div className="toast" role="status" aria-live="polite" key={notice}>
        {notice}
      </div>
    </Context.Provider>
  );
}
export function useApp() {
  const state = useContext(Context);
  if (!state) throw new Error('AppProvider is required');
  return state;
}
export function defaultNewGoal(today: string): Goal {
  return {
    id: crypto.randomUUID(),
    title: '',
    description: '',
    startDate: today,
    endDate: shiftDate(today, 30),
    status: 'active',
    reminder: false,
    color: 'blue',
    entries: [],
  };
}
