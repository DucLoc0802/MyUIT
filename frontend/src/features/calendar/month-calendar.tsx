'use client';
import { useState } from 'react';
import type { CalendarEvent } from '../../domain/calendar/calendar-event.types.ts';
import { formatDate } from '@/domain/learning-goals/goals';
import { Modal } from '../../components/ui';
import './styles/month-calendar.css';
import { calendarEventTitle as eventTitle } from '@/features/calendar/calendar-presentation';

export function MonthCalendar({
  days,
  month,
  today,
  events,
  conflictIds,
  onSelect,
  onCreate,
}: {
  days: string[];
  month: string;
  today: string;
  events: CalendarEvent[];
  conflictIds: string[];
  onSelect: (event: CalendarEvent) => void;
  onCreate: (date: string) => void;
}) {
  const [expandedDate, setExpandedDate] = useState<string | null>(null);
  const byDate = new Map<string, CalendarEvent[]>();
  for (const event of events.toSorted(
    (a, b) =>
      a.start.localeCompare(b.start) ||
      a.end.localeCompare(b.end) ||
      a.id.localeCompare(b.id),
  )) {
    const list = byDate.get(event.date) ?? [];
    list.push(event);
    byDate.set(event.date, list);
  }
  function chip(event: CalendarEvent) {
    const title = eventTitle(event);
    const category =
      event.importedClass?.component === 'practice'
        ? 'practice'
        : event.importedClass
          ? 'lecture'
          : event.category;
    return (
      <button
        key={event.id}
        className={`month-event-chip ${category} ${conflictIds.includes(event.id) ? 'conflicting' : ''}`}
        title={title}
        aria-label={title}
        onClick={() => onSelect(event)}
      >
        <span>{title}</span>
      </button>
    );
  }
  return (
    <>
      <div
        className="calendar-scroll month-scroll"
        role="region"
        aria-label="Lịch tháng"
      >
        <div className="schedule-calendar month">
          {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((day) => (
            <div className="month-week-label" key={day}>
              {day}
            </div>
          ))}
          {days.map((day) => {
            const daily = byDate.get(day) ?? [];
            return (
              <section
                className={`schedule-day ${day === today ? 'current' : ''} ${day.slice(0, 7) !== month ? 'adjacent' : ''}`}
                key={day}
                aria-label={formatDate(day, { year: 'numeric' })}
                data-date={day}
              >
                <header>
                  <button
                    className="month-date"
                    aria-label={`Xem sự kiện ngày ${formatDate(day)}`}
                    aria-current={day === today ? 'date' : undefined}
                    onClick={() => setExpandedDate(day)}
                  >
                    {Number(day.slice(8))}
                  </button>
                  <button
                    className="month-add"
                    aria-label={`Thêm sự kiện ngày ${formatDate(day)}`}
                    onClick={() => onCreate(day)}
                  >
                    +
                  </button>
                </header>
                <div className="day-events">
                  {daily.slice(0, 3).map(chip)}
                  {daily.length > 3 && (
                    <button
                      className="month-more"
                      onClick={() => setExpandedDate(day)}
                    >
                      +{daily.length - 3} thêm
                    </button>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      </div>
      <Modal
        open={!!expandedDate}
        onOpenChange={(open) => {
          if (!open) setExpandedDate(null);
        }}
        title="Sự kiện trong ngày"
        description={
          expandedDate ? formatDate(expandedDate, { year: 'numeric' }) : ''
        }
      >
        <div className="month-day-list">
          {expandedDate && !byDate.get(expandedDate)?.length && (
            <p>Chưa có sự kiện trong ngày này.</p>
          )}
          {expandedDate &&
            (byDate.get(expandedDate) ?? []).map((event) => (
              <button
                key={event.id}
                onClick={() => {
                  setExpandedDate(null);
                  onSelect(event);
                }}
              >
                <strong>{eventTitle(event)}</strong>
                <span>
                  {event.start}–{event.end} ·{' '}
                  {event.location || 'Chưa có địa điểm'}
                </span>
                {event.importedClass && (
                  <small>
                    {event.importedClass.code} · {event.importedClass.format}
                  </small>
                )}
              </button>
            ))}
          <button
            className="button secondary"
            onClick={() => {
              if (expandedDate) {
                onCreate(expandedDate);
                setExpandedDate(null);
              }
            }}
          >
            Thêm sự kiện
          </button>
        </div>
      </Modal>
    </>
  );
}
