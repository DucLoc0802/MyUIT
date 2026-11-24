'use client';
import { WinterChromeSnow } from '@/shell/theme/seasonal-art';
import { useEffect, useState } from 'react';
import { DateTime } from 'luxon';
import { Target, Clock3, CalendarDays, ChevronDown } from 'lucide-react';
import { api } from '@/lib/api';
import { campusTeaching } from '@/features/campus/campus-academics';
import { subscribeLocalData } from '@/local-db/database';
import { TimetableRepository } from '@/local-db/repositories/timetable.repository.ts';
import { upcomingCalendar } from '@/domain/calendar/upcoming-calendar';
import { eventInstant, urgency } from '@/domain/calendar/calendar-model';
import { goalSummary, canEditDate } from '@/domain/learning-goals/goals';
import type { CalendarEvent } from '../../domain/calendar/calendar-event.types.ts';
import { useApp } from '../../shell/app-shell/app-provider';
import { useCalendarClock } from '../../shell/time/use-calendar-clock';
import { TeachingSummary } from './components/teaching-summary';
import { campusDueToday } from './campus-teaching.presentation';
import {
  datedTasks,
  formatStudyDate,
  studyTaskHref,
} from '@/domain/study/study';
import { useStudyTasks } from '@/features/study-workspace/use-study-records';
import { useStudyDate } from '@/shell/time/use-study-date';
import './styles/next-class.css';
import './styles/academic-hud.css';

export function CampusHud({
  collapsed,
  onToggle,
  launch,
  focus,
  calendarOnly = false,
}: {
  collapsed: boolean;
  onToggle: () => void;
  launch: (href: string) => void;
  focus: (room: string) => void;
  calendarOnly?: boolean;
}) {
  const { user, goals, today, mode, busy, updateEntry } = useApp();
  const zone = user?.timezone ?? 'Asia/Ho_Chi_Minh';
  const now = useCalendarClock();
  const studyToday = useStudyDate();
  const { rows: studyTasks } = useStudyTasks();
  const calendarDate = now
    ? DateTime.fromMillis(now, { zone }).toISODate()
    : today;
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [hasSchedule, setHasSchedule] = useState(false);
  const [upcoming, setUpcoming] = useState<CalendarEvent[]>([]);
  const [error, setError] = useState('');
  const [warnings, setWarnings] = useState<string[]>([]);
  const [retry, setRetry] = useState(0);
  const [actionError, setActionError] = useState('');
  useEffect(() => {
    let active = true,
      request = 0;
    async function load() {
      const id = ++request;
      try {
        const date = DateTime.now().setZone(zone);
        const [result, raw] = await Promise.all([
          api<{ items: CalendarEvent[]; warnings?: string[] }>(
            `/events?from=${date.minus({ days: 1 }).toISODate()}&to=${date.plus({ days: 62 }).toISODate()}`,
          ),
          TimetableRepository.getAllRawEvents(),
        ]);
        const activities = upcomingCalendar(raw, date);
        if (active && id === request) {
          setEvents(result.items);
          setHasSchedule(
            raw.some(
              (e) =>
                e.ics ||
                e.importedClass ||
                e.kind === 'teaching' ||
                e.category === 'class',
            ),
          );
          setUpcoming(activities.items as CalendarEvent[]);
          setWarnings([
            ...new Set([...(result.warnings ?? []), ...activities.warnings]),
          ]);
          setError('');
        }
      } catch (e) {
        if (active && id === request)
          setError(
            e instanceof Error ? e.message : 'Không đọc được lịch đã lưu.',
          );
      }
    }
    void load();
    const unsubscribe = subscribeLocalData((change) => {
      if (
        change.store === 'events' ||
        change.store === 'registration_plans' ||
        change.store === 'timetable_imports'
      )
        void load();
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [zone, calendarDate, retry]);
  const schedule = campusTeaching(events, now, zone);
  const activeGoals = goals.filter((g) => g.status === 'active');
  const goal = activeGoals[0];
  const deadlines = upcoming
    .filter(
      (e) =>
        (e.kind === 'exam' && eventInstant(e) >= now) ||
        (e.kind === 'deadline' && !e.completedAt),
    )
    .sort((a, b) => eventInstant(a) - eventInstant(b));
  const pendingTasks = datedTasks(studyTasks).filter(
    (task) => !task.completedAt,
  );
  const overdueTasks = pendingTasks
    .filter((task) => task.dueDate < studyToday)
    .reverse();
  const upcomingTasks = pendingTasks.filter(
    (task) => task.dueDate >= studyToday,
  );
  const dueToday =
    campusDueToday(upcoming, now, zone) +
    upcomingTasks.filter((task) => task.dueDate === studyToday).length;
  return (
    <div
      className={`academic-awareness ${calendarOnly ? 'glass-calendar-summary' : 'campus-hud'}`}
      data-collapsed={collapsed}
    >
      {!calendarOnly && <WinterChromeSnow />}
      {!calendarOnly && (
        <button
          className="hud-toggle"
          onClick={onToggle}
          aria-expanded={!collapsed}
        >
          <span className="hud-heading-icon">
            <CalendarDays size={19} aria-hidden="true" />
          </span>
          <span className="hud-heading">
            <strong>Hôm nay</strong>
            <small>
              {DateTime.fromMillis(now, { zone })
                .setLocale('vi')
                .toFormat('cccc, dd/MM')}
            </small>
          </span>
          <ChevronDown size={18} className="hud-chevron" aria-hidden="true" />
          <span className="hud-counts">
            <span className="hud-count" data-empty={!schedule.today.length}>
              {schedule.today.length} buổi học
            </span>
            <span
              className="hud-count hud-count-deadline"
              data-empty={!dueToday}
              aria-label={`Đến hạn hôm nay: ${dueToday}`}
            >
              {dueToday} đến hạn hôm nay
            </span>
          </span>
        </button>
      )}
      {(!collapsed || calendarOnly) && (
        <div className="hud-sections">
          {error ? (
            <p role="alert">
              {error}{' '}
              <button onClick={() => setRetry((v) => v + 1)}>Thử lại</button>
            </p>
          ) : (
            <>
              {warnings.map((w) => (
                <p role="status" key={w}>
                  {w}
                </p>
              ))}
              <TeachingSummary
                schedule={schedule}
                now={now}
                zone={zone}
                hasSchedule={hasSchedule}
                launch={launch}
                focus={focus}
              />
            </>
          )}
          {!calendarOnly && (
            <>
              <section className="hud-goals">
                <header>
                  <h2>
                    <Target size={16} />
                    Mục tiêu học tập · {activeGoals.length}
                  </h2>
                  <button onClick={() => launch('/goals')}>Mở</button>
                </header>
                {goal ? (
                  <>
                    <button
                      className="hud-event"
                      onClick={() =>
                        launch(`/goals/${encodeURIComponent(goal.id)}`)
                      }
                    >
                      <strong>{goal.title}</strong>
                      <span>
                        {goalSummary(goal, today, mode).streak} ngày liên tiếp
                      </span>
                    </button>
                    <button
                      disabled={
                        busy ||
                        !canEditDate(goal, today, today) ||
                        goal.entries.some(
                          (e) => e.date === today && e.checkedIn,
                        )
                      }
                      onClick={() => {
                        void updateEntry(goal.id, today, {
                          checkedIn: true,
                        }).then((saved) =>
                          setActionError(
                            saved
                              ? ''
                              : 'Chưa lưu được điểm danh. Hãy mở mục tiêu để kiểm tra và thử lại.',
                          ),
                        );
                      }}
                    >
                      {goal.entries.some((e) => e.date === today && e.checkedIn)
                        ? 'Đã điểm danh hôm nay'
                        : 'Điểm danh hôm nay'}
                    </button>
                  </>
                ) : (
                  <button onClick={() => launch('/goals')}>
                    Thêm mục tiêu học tập
                  </button>
                )}
              </section>
              <section className="hud-deadlines">
                <header>
                  <h2>
                    <Clock3 size={16} />
                    Sắp đến hạn · {deadlines.length + upcomingTasks.length}
                  </h2>
                  <button onClick={() => launch('/calendar?view=activity')}>
                    Mở lịch
                  </button>
                </header>
                {!deadlines.length && !upcomingTasks.length && (
                  <p>Không có lịch thi hoặc deadline sắp tới.</p>
                )}
                {upcomingTasks.slice(0, 2).map((task) => (
                  <button
                    className="hud-event"
                    key={task.id}
                    type="button"
                    onClick={() => launch(studyTaskHref(task.id))}
                  >
                    <strong>{task.title}</strong>
                    <span>
                      {task.dueDate === studyToday
                        ? 'Đến hạn hôm nay'
                        : `Hạn ${formatStudyDate(task.dueDate)}`}
                    </span>
                  </button>
                ))}
                {deadlines.slice(0, 2).map((e) => (
                  <button
                    className="hud-event"
                    key={e.id}
                    onClick={() =>
                      launch(
                        `/calendar?view=activity&date=${e.date}&event=${encodeURIComponent(e.id)}`,
                      )
                    }
                  >
                    <strong>{e.title}</strong>
                    <span>
                      {e.kind === 'exam' ? 'Lịch thi' : 'Deadline'} ·{' '}
                      {DateTime.fromMillis(eventInstant(e), { zone }).toFormat(
                        'dd/MM HH:mm',
                      )}{' '}
                      · {e.kind === 'deadline' ? urgency(e, now) : 'Sắp thi'}
                    </span>
                  </button>
                ))}
                {!!overdueTasks.length && (
                  <>
                    <h3>Trễ hạn · {overdueTasks.length}</h3>
                    {overdueTasks.slice(0, 2).map((task) => (
                      <button
                        className="hud-event"
                        key={task.id}
                        type="button"
                        onClick={() => launch(studyTaskHref(task.id))}
                      >
                        <strong>{task.title}</strong>
                        <span>Hạn {formatStudyDate(task.dueDate)}</span>
                      </button>
                    ))}
                  </>
                )}
              </section>
            </>
          )}
        </div>
      )}
      {actionError && <p role="alert">{actionError}</p>}
    </div>
  );
}
