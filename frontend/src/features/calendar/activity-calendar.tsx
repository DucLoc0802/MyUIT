'use client';
import { useEffect, useRef, useState } from 'react';
import {
  CalendarDays,
  AlarmClock,
  CheckCircle2,
  GraduationCap,
} from 'lucide-react';
import type { CalendarEvent } from '../../domain/calendar/calendar-event.types.ts';
import { eventKind, kindLabels, urgency } from '@/domain/calendar/calendar-model';
import { arrangeIntervals, minutes } from '@/features/calendar/calendar-layout';
import { formatDate } from '@/domain/learning-goals/goals';
import './calendar-features.css';
import { useCalendarClock } from '../../shell/time/use-calendar-clock';

export function ActivityLabel({ event }: { event: CalendarEvent }) {
  const kind = eventKind(event);
  const now = useCalendarClock();
  const Icon =
    kind === 'deadline'
      ? event.completedAt
        ? CheckCircle2
        : AlarmClock
      : kind === 'exam'
        ? GraduationCap
        : CalendarDays;
  return (
    <span className={`activity-label kind-${kind}`}>
      <Icon size={15} />
      {kindLabels[kind]}
      {kind === 'deadline' && now ? ` · ${urgency(event, now)}` : ''}
    </span>
  );
}
export function ActivityCalendar({
  days,
  date,
  today,
  events,
  view,
  onSelect,
  onCreate,
}: {
  days: string[];
  date: string;
  today: string;
  events: CalendarEvent[];
  view: 'day' | 'week' | 'month';
  onSelect: (e: CalendarEvent) => void;
  onCreate: (date: string) => void;
}) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const [mobileDate, setMobileDate] = useState(date);
  const selectedDay = days.includes(mobileDate) ? mobileDate : days[0]!;
  const clockScroll = useRef<HTMLDivElement>(null);
  const firstDay = days[0];
  const firstMinute = Math.min(
    24 * 60,
    ...events
      .filter(
        (e) => days.includes(e.date) && e.kind !== 'deadline' && !e.allDay,
      )
      .map((e) => minutes(e.start)),
  );
  useEffect(() => {
    if (view === 'week' && clockScroll.current)
      clockScroll.current.scrollTop = Math.max(
        0,
        ((firstMinute < 24 * 60 ? firstMinute : 8 * 60) - 60) / 1.5,
      );
  }, [view, firstDay, firstMinute]);
  const onDay = (day: string) =>
    events
      .filter(
        (e) =>
          e.date <= day &&
          (e.endDate ?? e.date) >= day &&
          !(e.allDay && e.endDate === day && e.date !== day),
      )
      .sort((a, b) => a.start.localeCompare(b.start));
  function agenda(day: string) {
    const items = onDay(day);
    return (
      <section className="activity-agenda" aria-label={`Hoạt động ngày ${day}`}>
        <h3>{formatDate(day, { weekday: 'long' })}</h3>
        {!items.length && (
          <p className="muted">
            Chưa có hoạt động nào. Hãy thêm lịch thi, deadline hoặc sự kiện cá
            nhân.
          </p>
        )}
        {items.map((event) => (
          <button
            className={`activity-entry kind-${eventKind(event)}`}
            key={event.id}
            onClick={() => onSelect(event)}
          >
            <ActivityLabel event={event} />
            <strong>{event.title}</strong>
            <span>
              {event.allDay
                ? 'Cả ngày'
                : event.kind === 'deadline'
                  ? `Hạn ${event.start}`
                  : `${event.start}${event.endUnknown ? ' · Chưa rõ giờ kết thúc' : `–${event.end}`}`}
              {event.endDate && event.endDate !== event.date
                ? ` · đến ${formatDate(event.endDate)}`
                : ''}{' '}
              · {event.location || 'Chưa có địa điểm'}
            </span>
          </button>
        ))}
        <button className="button secondary" onClick={() => onCreate(day)}>
          Thêm hoạt động ngày này
        </button>
      </section>
    );
  }
  return (
    <div className="activity-calendar">
      <div className="activity-mobile">
        <label>
          Ngày đang xem
          <input
            aria-label="Ngày hoạt động trên điện thoại"
            type="date"
            value={selectedDay}
            min={days[0]}
            max={days.at(-1)}
            onChange={(e) => setMobileDate(e.target.value)}
          />
        </label>
        {agenda(selectedDay)}
      </div>
      <div className="activity-desktop">
        {view === 'month' ? (
          <>
            <div className="activity-month">
              {days.map((day) => {
                const items = onDay(day);
                return (
                  <section key={day} className={day === today ? 'current' : ''}>
                    <button
                      className="activity-day-number"
                      onClick={() => setExpanded(day)}
                    >
                      {formatDate(day, { day: 'numeric', month: 'numeric' })}
                    </button>
                    {items.slice(0, 3).map((event) => (
                      <button
                        key={event.id}
                        className={`activity-month-item kind-${eventKind(event)}`}
                        onClick={() => onSelect(event)}
                      >
                        <ActivityLabel event={event} />
                        <strong>
                          {event.start} · {event.title}
                        </strong>
                      </button>
                    ))}
                    {items.length > 3 && (
                      <button
                        className="button secondary"
                        onClick={() => setExpanded(day)}
                      >
                        +{items.length - 3} hoạt động
                      </button>
                    )}
                  </section>
                );
              })}
            </div>
            {expanded && agenda(expanded)}
          </>
        ) : view === 'day' ? (
          agenda(days[0]!)
        ) : (
          <>
            <div className="activity-week-markers">
              {days.map((day) => (
                <section key={day}>
                  <h3>
                    {formatDate(day, { weekday: 'short', day: 'numeric' })}
                  </h3>
                  {onDay(day)
                    .filter(
                      (e) =>
                        e.kind === 'deadline' ||
                        e.allDay ||
                        (e.endDate && e.endDate !== e.date),
                    )
                    .map((e) => (
                      <button
                        className={`activity-month-item kind-${eventKind(e)}`}
                        key={e.id}
                        onClick={() => onSelect(e)}
                      >
                        <ActivityLabel event={e} />
                        <strong>
                          {e.start} · {e.title}
                        </strong>
                      </button>
                    ))}
                </section>
              ))}
            </div>
            <div
              className="activity-clock-scroll"
              ref={clockScroll}
              role="region"
              aria-label="Lịch hoạt động theo giờ từ 0 đến 24"
              tabIndex={0}
            >
              <div className="activity-clock-axis">
                {Array.from({ length: 24 }, (_, h) => (
                  <span key={h}>{String(h).padStart(2, '0')}:00</span>
                ))}
              </div>
              <div className="activity-clock-days">
                {days.map((day) => (
                  <div className="activity-clock-day" key={day}>
                    {arrangeIntervals(
                      onDay(day).filter(
                        (e) =>
                          e.kind !== 'deadline' &&
                          !e.allDay &&
                          (!e.endDate || e.endDate === e.date),
                      ),
                    ).map(({ event, lane, lanes }) => (
                      <button
                        key={event.id}
                        className={`activity-clock-event kind-${eventKind(event)}`}
                        title={`${event.title} · ${kindLabels[eventKind(event)]} · ${event.start}–${event.end}`}
                        aria-label={`${event.title} · ${kindLabels[eventKind(event)]} · ${event.start}–${event.end}`}
                        style={{
                          top: `${minutes(event.start) / 1.5}px`,
                          height: `${Math.max(30, (minutes(event.end) - minutes(event.start)) / 1.5)}px`,
                          left: `${(lane * 100) / lanes}%`,
                          width: `${100 / lanes}%`,
                        }}
                        onClick={() => onSelect(event)}
                      >
                        <strong>{event.title}</strong>
                        <span>
                          {event.start}–{event.endUnknown ? '?' : event.end}
                        </span>
                        <ActivityLabel event={event} />
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
