'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { DateTime } from 'luxon';
import type { CalendarEvent } from '../../domain/calendar/calendar-event.types.ts';
import { TimetableRepository } from '@/local-db/repositories/timetable.repository.ts';
import { subscribeLocalData } from '@/local-db/database';
import { upcomingCalendar } from '@/domain/calendar/upcoming-calendar';
import { eventInstant, urgency } from '@/domain/calendar/calendar-model';
import { ActivityLabel } from '../calendar/activity-calendar';
import { useApp } from '../../shell/app-shell/app-provider';

export function UpcomingActivities() {
  const { user } = useApp();
  const [items, setItems] = useState<CalendarEvent[]>([]);
  const [error, setError] = useState('');
  const [warnings, setWarnings] = useState<string[]>([]);
  const [now, setNow] = useState(0);
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const now = DateTime.now().setZone(
          user?.timezone ?? 'Asia/Ho_Chi_Minh',
        );
        const raw = await TimetableRepository.getAllRawEvents();
        const result = upcomingCalendar(raw, now);
        if (active) {
          setItems(result.items as CalendarEvent[]);
          setNow(Date.now());
          setError('');
          setWarnings(result.warnings);
        }
      } catch (e) {
        if (active)
          setError(
            e instanceof Error ? e.message : 'Không đọc được hoạt động.',
          );
      }
    }
    void load();
    const unsubscribe = subscribeLocalData((change) => {
      if (change.store === 'events') void load();
    });
    const timer = setInterval(() => {
      void load();
    }, 60000);
    return () => {
      active = false;
      unsubscribe();
      clearInterval(timer);
    };
  }, [user?.timezone]);
  const relevant = items.filter(
    (e) =>
      (e.kind === 'exam' && eventInstant(e) >= now) ||
      (e.kind === 'deadline' && !e.completedAt),
  );
  const overdue = relevant
    .filter((e) => e.kind === 'deadline' && eventInstant(e) < now)
    .sort((a, b) => eventInstant(a) - eventInstant(b));
  const future = relevant
    .filter((e) => eventInstant(e) >= now)
    .sort((a, b) => eventInstant(a) - eventInstant(b));
  function item(e: CalendarEvent) {
    return (
      <Link
        key={e.id}
        href={`/calendar?view=activity&date=${e.date}&event=${encodeURIComponent(e.id)}`}
      >
        <ActivityLabel event={e} />
        <strong>{e.title}</strong>
        <span>
          {e.date.split('-').reverse().join('/')} · {e.start}
        </span>
        <span>
          {e.kind === 'deadline'
            ? urgency(e, now)
            : `Còn ${Math.max(0, Math.ceil((eventInstant(e) - now) / 3600000))} giờ`}
        </span>
      </Link>
    );
  }
  return (
    <section className="upcoming-section winter-surface">
      <h2>Sắp đến hạn</h2>
      {warnings.map((message) => (
        <p className="warning-callout" key={message}>
          {message}
        </p>
      ))}
      {error ? (
        <p className="form-error">{error}</p>
      ) : (
        <>
          {overdue.length > 0 && (
            <>
              <h3>Quá hạn ({overdue.length})</h3>
              {overdue.slice(0, 2).map(item)}
            </>
          )}
          {future
            .slice(0, Math.max(0, 5 - Math.min(overdue.length, 2)))
            .map(item)}
          {!relevant.length && (
            <p className="muted">
              Chưa có lịch thi hoặc deadline chưa hoàn thành sắp tới.
            </p>
          )}
          {overdue.length > 2 && (
            <Link href="/calendar?view=activity">
              Xem các deadline quá hạn còn lại
            </Link>
          )}
        </>
      )}
      <p className="field-help">
        Theo dõi trong ứng dụng; không gửi nhắc giờ khi ứng dụng đã đóng.
      </p>
    </section>
  );
}
