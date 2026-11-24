'use client';

import { CalendarDays, ChevronRight, Moon, Sun, Sunrise } from 'lucide-react';
import type { CalendarEvent } from '@/domain/calendar/calendar-event.types';
import {
  eventInstant,
  eventKind,
  kindLabels,
  urgency,
} from '@/domain/calendar/calendar-model';
import { campusRoom } from '@/features/campus/campus-locations';
import { useCampusLocations } from '@/features/campus/use-campus-locations';
import { useConnectivity } from '@/shell/pwa/connectivity';
import { useCalendarClock } from '@/shell/time/use-calendar-clock';
import { useApp } from '@/shell/app-shell/app-provider';
import { calendarEventTitle } from './calendar-presentation';
import { RoomBadge } from './room-badge';
import './styles/mobile-day-schedule.css';

const groups = [
  { label: 'Cả ngày và hạn nộp', Icon: CalendarDays },
  { label: 'Buổi sáng', Icon: Sunrise },
  { label: 'Buổi chiều', Icon: Sun },
  { label: 'Buổi tối', Icon: Moon },
];

function groupFor(event: CalendarEvent, date: string) {
  if (event.allDay || eventKind(event) === 'deadline') return 0;
  if (event.date < date || event.start < '12:00') return 1;
  return event.start < '17:45' ? 2 : 3;
}

function accentFor(value: string) {
  let index = 0;
  for (const character of value.toUpperCase())
    index = (index * 31 + character.codePointAt(0)!) % 5;
  return index;
}

export function MobileDaySchedule({
  date,
  events,
  conflictIds,
  teaching,
  onSelect,
  onCreate,
}: {
  date: string;
  events: CalendarEvent[];
  conflictIds: string[];
  teaching: boolean;
  onSelect: (event: CalendarEvent) => void;
  onCreate: () => void;
}) {
  const { state } = useConnectivity();
  const now = useCalendarClock();
  const { user, today } = useApp();
  const items = events
    .filter(
      (event) =>
        event.date <= date &&
        (event.endDate ?? event.date) >= date &&
        !(event.allDay && event.endDate === date && event.date !== date),
    )
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        a.start.localeCompare(b.start) ||
        a.id.localeCompare(b.id),
    );
  const canLocate = state === 'online';
  const locations = useCampusLocations(
    canLocate && items.some((event) => Boolean(event.location.trim())),
  );

  return (
    <section
      className="mobile-day-schedule"
      aria-label={teaching ? 'Lịch học theo ngày' : 'Hoạt động theo ngày'}
    >
      {teaching && (
        <p className="mobile-day-count">
          {date === today && 'Hôm nay · '}
          {items.length} buổi học
        </p>
      )}
      {!items.length && (
        <div className="mobile-day-empty">
          <CalendarDays size={22} aria-hidden="true" />
          <p>
            {teaching
              ? 'Chưa có buổi học trong ngày này.'
              : 'Chưa có hoạt động trong ngày này.'}
          </p>
          <button className="button secondary" onClick={onCreate}>
            {teaching ? 'Thêm buổi học' : 'Thêm hoạt động'}
          </button>
        </div>
      )}
      {groups.map(({ label, Icon }, index) => {
        const sessions = items.filter(
          (event) => groupFor(event, date) === index,
        );
        if (!sessions.length) return null;
        return (
          <div className="mobile-day-group" key={label}>
            <h3>
              <Icon size={18} aria-hidden="true" />
              {label}
            </h3>
            <ul>
              {sessions.map((event) => {
                const kind = eventKind(event);
                const meta = event.portalClass ?? event.importedClass;
                const code = meta?.code || event.course;
                const room = event.location.trim();
                const match =
                  canLocate && room ? campusRoom(room, locations.rooms) : null;
                const zone = event.timezone ?? user?.timezone;
                const start = event.startsAt
                  ? Date.parse(event.startsAt)
                  : eventInstant({ ...event, timezone: zone });
                const end = event.endsAt
                  ? Date.parse(event.endsAt)
                  : eventInstant({
                      date: event.endDate ?? event.date,
                      start: event.end,
                      timezone: zone,
                    });
                const active =
                  now &&
                  !event.allDay &&
                  !event.endUnknown &&
                  kind === 'teaching' &&
                  now >= start &&
                  now < end;
                const status = conflictIds.includes(event.id)
                  ? 'Trùng giờ'
                  : active
                    ? 'Đang học'
                    : kind === 'deadline' && now
                      ? urgency(event, now)
                      : kind !== 'teaching'
                        ? kindLabels[kind]
                        : '';
                return (
                  <li
                    key={event.id}
                    className="mobile-day-entry"
                    data-accent={accentFor(
                      meta?.courseCode ||
                        event.course ||
                        calendarEventTitle(event),
                    )}
                  >
                    <div className="mobile-day-time">
                      <strong>{event.allDay ? 'Cả ngày' : event.start}</strong>
                      {!event.allDay &&
                        kind !== 'deadline' &&
                        !event.endUnknown && (
                          <span>
                            {event.end}
                            {event.endDate && event.endDate !== event.date && (
                              <small>
                                {event.endDate.slice(8)}/
                                {event.endDate.slice(5, 7)}
                              </small>
                            )}
                          </span>
                        )}
                    </div>
                    <article className="mobile-class-card">
                      <button
                        type="button"
                        className="mobile-class-detail"
                        onClick={() => onSelect(event)}
                      >
                        <span>
                          {code && <small>{code}</small>}
                          <strong>{calendarEventTitle(event)}</strong>
                        </span>
                        <ChevronRight size={17} aria-hidden="true" />
                      </button>
                      <div className="mobile-class-meta">
                        {(room || kind === 'teaching') && (
                          <RoomBadge
                            room={room}
                            mappedRoom={match?.name}
                            offline={
                              state === 'offline' || state === 'degraded'
                            }
                          />
                        )}
                        {status && (
                          <span
                            className="mobile-class-status"
                            data-kind={kind}
                            data-conflict={conflictIds.includes(event.id)}
                          >
                            {status}
                          </span>
                        )}
                      </div>
                    </article>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </section>
  );
}
