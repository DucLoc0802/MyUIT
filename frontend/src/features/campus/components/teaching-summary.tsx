'use client';
import { CalendarDays } from 'lucide-react';
import { DateTime } from 'luxon';
import type { campusTeaching } from '../campus-academics';
import { NextClassCard } from './next-class-card';
import { teachingAvailability } from '../campus-teaching.presentation';
export function TeachingSummary({
  schedule,
  now,
  zone,
  hasSchedule,
  launch,
  focus,
}: {
  schedule: ReturnType<typeof campusTeaching>;
  now: number;
  zone: string;
  hasSchedule: boolean;
  launch: (href: string) => void;
  focus: (room: string) => void;
}) {
  const today = DateTime.fromMillis(now, { zone }).toISODate();
  const availability = teachingAvailability(schedule, hasSchedule);
  const future =
    schedule.upcoming &&
    DateTime.fromMillis(schedule.upcoming.start, { zone }).toISODate() !== today
      ? schedule.upcoming
      : null;
  return (
    <>
      <section className="hud-today" aria-label="Lịch học hôm nay">
        <header>
          <h2>
            <CalendarDays size={16} aria-hidden="true" />
            Lịch hôm nay · {schedule.today.length}
          </h2>
          <button onClick={() => launch('/calendar')}>Xem lịch</button>
        </header>
        {availability.todayMessage && (
          <p className="hud-empty">{availability.todayMessage}</p>
        )}
        {schedule.active.length > 1 && (
          <p className="hud-overlap" role="status">
            Có {schedule.active.length} buổi học trùng giờ.
          </p>
        )}
        {schedule.remaining.slice(0, 2).map((row, index) => (
          <NextClassCard
            key={row.event.id}
            row={row}
            now={now}
            zone={zone}
            primary={
              index === 0 || schedule.upcoming?.event.id === row.event.id
            }
            launch={launch}
            focus={focus}
          />
        ))}
        {schedule.remaining.length > 2 && (
          <button onClick={() => launch('/calendar')}>
            +{schedule.remaining.length - 2} lớp khác
          </button>
        )}
      </section>
      {future && (
        <section className="hud-future" aria-label="Buổi học ở ngày khác">
          <NextClassCard
            row={future}
            now={now}
            zone={zone}
            launch={launch}
            focus={focus}
          />
        </section>
      )}
      {availability.upcomingMessage && (
        <div className="hud-schedule-empty">
          <p>{availability.upcomingMessage}</p>
          {availability.importHref && (
            <button onClick={() => launch(availability.importHref!)}>
              Nhập lịch ICS
            </button>
          )}
        </div>
      )}
    </>
  );
}
