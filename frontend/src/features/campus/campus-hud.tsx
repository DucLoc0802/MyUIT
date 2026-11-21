'use client';
import { useEffect, useState } from 'react';
import { DateTime } from 'luxon';
import {
  CalendarDays,
  Target,
  Clock3,
  ChevronDown,
  MapPin,
} from 'lucide-react';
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
  const calendarDate = now
    ? DateTime.fromMillis(now, { zone }).toISODate()
    : today;
  const [events, setEvents] = useState<CalendarEvent[]>([]);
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
  const rows = schedule.remaining.slice(0, 2);
  if (!rows.length && schedule.next) rows.push(schedule.next);
  const activeGoals = goals.filter((g) => g.status === 'active');
  const goal = activeGoals[0];
  const deadlines = upcoming
    .filter(
      (e) =>
        (e.kind === 'exam' && eventInstant(e) >= now) ||
        (e.kind === 'deadline' && !e.completedAt),
    )
    .sort((a, b) => eventInstant(a) - eventInstant(b));
  const clock = (instant: number) =>
    DateTime.fromMillis(instant, { zone }).toFormat('HH:mm');
  return (
    <div
      className={calendarOnly ? 'glass-calendar-summary' : 'campus-hud'}
      data-collapsed={collapsed}
    >
      {!calendarOnly && (
        <button
          className="hud-toggle"
          onClick={onToggle}
          aria-expanded={!collapsed}
        >
          <CalendarDays size={17} />
          <strong>Hôm nay</strong>
          <span>
            {schedule.today.length} buổi · {deadlines.length} đến hạn
          </span>
          <ChevronDown size={17} />
        </button>
      )}
      {!calendarOnly && (
        <div className="hud-campus-tools">
          <button onClick={() => launch('/campus-day')}>Ngày ở campus</button>
          <button onClick={() => launch('/campus-services')}>
            Dịch vụ sinh viên
          </button>
        </div>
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
              <section>
                <header>
                  <h2>
                    <CalendarDays size={16} />
                    Lịch hôm nay · {schedule.today.length}
                  </h2>
                  <button onClick={() => launch('/calendar')}>Xem lịch</button>
                </header>
                {!rows.length && (
                  <p>
                    Chưa có buổi học sắp tới. Mở Ngày ở campus để xem lịch hoặc
                    nhập ICS.
                  </p>
                )}
                {!schedule.remaining.length && schedule.today.length > 0 && (
                  <p>Các buổi học hôm nay đã kết thúc.</p>
                )}
                {rows.map(({ event, start, end }) => (
                  <div className="hud-row" key={event.id}>
                    <button
                      className="hud-event"
                      onClick={() =>
                        launch(
                          `/calendar?date=${event.date}&event=${encodeURIComponent(event.id)}`,
                        )
                      }
                    >
                      <small>
                        {start <= now && end > now
                          ? 'Đang học'
                          : schedule.next?.event.id === event.id
                            ? 'Lớp học tiếp theo'
                            : 'Sắp tới'}{' '}
                        · {clock(start)}–{clock(end)}
                        {!schedule.today.some((e) => e.event.id === event.id) &&
                          ` · ${DateTime.fromMillis(start, { zone }).toFormat('dd/MM')}`}
                      </small>
                      <strong>{event.title}</strong>
                      <span>
                        {event.importedClass?.code ??
                          event.portalClass?.code ??
                          event.course ??
                          'Buổi học'}{' '}
                        · {event.location || 'Chưa có phòng'}
                      </span>
                    </button>
                    {event.location && (
                      <button
                        className="hud-locate"
                        aria-label={`Định vị phòng ${event.location}`}
                        onClick={() => focus(event.location)}
                      >
                        <MapPin size={17} />
                      </button>
                    )}
                  </div>
                ))}
                {schedule.remaining.length > 2 && (
                  <button onClick={() => launch('/calendar')}>
                    +{schedule.remaining.length - 2} lớp khác
                  </button>
                )}
              </section>
            </>
          )}
          {!calendarOnly && (
            <>
              <section>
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
              <section>
                <header>
                  <h2>
                    <Clock3 size={16} />
                    Sắp đến hạn · {deadlines.length}
                  </h2>
                  <button onClick={() => launch('/calendar?view=activity')}>
                    Mở lịch
                  </button>
                </header>
                {!deadlines.length && (
                  <p>Không có lịch thi hoặc deadline sắp tới.</p>
                )}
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
              </section>
            </>
          )}
        </div>
      )}
      {actionError && <p role="alert">{actionError}</p>}
    </div>
  );
}
