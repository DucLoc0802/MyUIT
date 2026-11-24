'use client';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ACADEMIC_PERIODS } from '@/domain/timetable/academic-periods';
import type { CalendarEvent } from '../../domain/calendar/calendar-event.types.ts';
import { weekdayName, shortDate } from '@/domain/timetable/personal-timetable';
import {
  scheduleRows,
  scheduleClusters,
} from '@/features/calendar/unified-schedule';
import { AcademicPeriodLabel } from '../../components/ui/academic-period-label';
import { AcademicTimetableCell } from '../../components/ui/academic-timetable-cell';
import { TimetableEventCard } from './timetable-event-card';
import { TimetableCard } from './timetable-card';
import { calendarEventTitle } from '@/features/calendar/calendar-presentation';
import { Modal } from '../../components/ui';
import { WeekdayHeading } from '../../components/ui/weekday-heading';
import './styles/personal-timetable.css';
import '../../components/ui/academic-timetable.css';
import { EveningSchedule } from './evening-schedule';

export function PersonalTimetable({
  days,
  today,
  events,
  conflictIds,
  onSelect,
  onCreate,
  onCreateEvening,
}: {
  days: string[];
  today: string;
  events: CalendarEvent[];
  conflictIds: string[];
  onSelect: (event: CalendarEvent) => void;
  onCreate: (date: string, start: string, end: string) => void;
  onCreateEvening?: (date?: string) => void;
}) {
  const [expanded, setExpanded] = useState<CalendarEvent[] | null>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const weekStart = days.length > 1 ? days[0] : undefined;
  const currentWeek = days.length > 1 && days.includes(today);
  useEffect(() => {
    const area = viewport.current;
    if (
      !area ||
      !currentWeek ||
      !window.matchMedia('(max-width: 767px)').matches
    )
      return;
    const day = area.querySelector('thead th.current');
    const boundary = area.getBoundingClientRect();
    const cell = day?.getBoundingClientRect();
    if (cell && cell.right > boundary.right)
      area.scrollLeft += cell.right - boundary.right;
  }, [weekStart, currentWeek]);
  const shown = events.filter((event) => days.includes(event.date));
  const rows = scheduleRows(shown);
  const columns = new Map(
    days.map((day) => [
      day,
      scheduleClusters(
        shown.filter((event) => event.date === day),
        rows,
      ),
    ]),
  );
  return (
    <div
      className={`personal-timetable ${days.length === 1 ? 'personal-day' : ''}`}
    >
      <p className="calendar-zone">
        Buổi học theo tiết UIT. Bấm ô trống để thêm buổi học, vuốt ngang để xem
        đủ ngày.
      </p>
      <div
        ref={viewport}
        className="semester-scroll"
        tabIndex={0}
        role="region"
        aria-label="Lịch cá nhân thống nhất, có thể cuộn ngang"
        style={
          {
            '--academic-grid-min-width':
              days.length === 1
                ? '340px'
                : 'var(--personal-week-width, 1080px)',
          } as CSSProperties
        }
      >
        <div className="personal-week-grid">
          <table className="semester-table personal-period-table">
            <caption className="sr-only">
              Lịch cá nhân theo ngày thực tế, gồm tiết 1–10 và các khung giờ bổ
              sung khi có hoạt động.
            </caption>
            <colgroup>
              <col className="semester-period-column" />
              {days.map((day) => (
                <col key={day} />
              ))}
            </colgroup>
            <thead>
              <tr>
                <th scope="col">Tiết / khung giờ</th>
                {days.map((day) => (
                  <th
                    scope="col"
                    key={day}
                    className={day === today ? 'current' : ''}
                  >
                    <WeekdayHeading date={day} today={today} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr
                  key={row.key}
                  data-slot={row.key}
                  className={
                    row.number === 6
                      ? 'semester-afternoon'
                      : row.number
                        ? ''
                        : 'personal-auxiliary-row'
                  }
                >
                  <th scope="row">
                    {row.number ? (
                      <AcademicPeriodLabel
                        period={ACADEMIC_PERIODS.find(
                          (period) => period.number === row.number,
                        )!}
                      />
                    ) : (
                      <span className="academic-period-label">
                        <strong>{row.label}</strong>
                        <small>
                          {row.start}–{row.end}
                        </small>
                      </span>
                    )}
                  </th>
                  {days.map((day) => {
                    const cluster = columns
                      .get(day)
                      ?.find(
                        (item) => item.first <= index && item.last >= index,
                      );
                    if (cluster && cluster.first !== index) return null;
                    const span = cluster ? cluster.last - cluster.first + 1 : 1;
                    const visible = cluster?.events.slice(0, 3) ?? [];
                    return (
                      <AcademicTimetableCell key={day} date={day} span={span}>
                        {cluster && span === 1 && cluster.events.length > 1 ? (
                          <TimetableCard
                            variant="personal"
                            compact
                            label={`Xem ${cluster.events.length} sự kiện ngày ${day}`}
                            title={cluster.events
                              .map(
                                (event) =>
                                  `${event.title} · ${event.start}–${event.end}`,
                              )
                              .join('\n')}
                            onClick={() => setExpanded(cluster.events)}
                          >
                            <strong className="semester-course-name">
                              {calendarEventTitle(cluster.events[0]!)}
                            </strong>
                            <span>+{cluster.events.length - 1} thêm</span>
                          </TimetableCard>
                        ) : cluster ? (
                          <>
                            {visible.map((event) => (
                              <TimetableEventCard
                                key={event.id}
                                event={event}
                                conflicting={conflictIds.includes(event.id)}
                                availablePeriods={
                                  (span -
                                    (cluster.events.length > 3 ? 0.5 : 0)) /
                                  visible.length
                                }
                                onSelect={onSelect}
                              />
                            ))}
                            {cluster.events.length > 3 && (
                              <button
                                className="personal-cluster-more"
                                aria-label={`Xem thêm ${cluster.events.length - 3} sự kiện ngày ${day}`}
                                onClick={() => setExpanded(cluster.events)}
                              >
                                +{cluster.events.length - 3} thêm
                              </button>
                            )}
                          </>
                        ) : (
                          <button
                            className="timetable-empty"
                            aria-label={`Thêm sự kiện ngày ${day} lúc ${row.start}`}
                            onClick={() => onCreate(day, row.start, row.end)}
                          >
                            <span aria-hidden="true">+</span>
                          </button>
                        )}
                      </AcademicTimetableCell>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <EveningSchedule
            days={days}
            events={shown}
            axisWidth="var(--academic-period-width)"
            conflictIds={conflictIds}
            onSelect={onSelect}
            onCreate={onCreateEvening}
          />
        </div>
      </div>
      <Modal
        open={!!expanded}
        onOpenChange={(open) => {
          if (!open) setExpanded(null);
        }}
        title="Sự kiện chung khung giờ"
        description={
          expanded?.[0]
            ? `${weekdayName(expanded[0].date)} ${shortDate(expanded[0].date)} · Giờ thực tế được giữ nguyên; bấm để xem hoặc chỉnh sửa.`
            : ''
        }
      >
        <div className="personal-cluster-list">
          {expanded?.map((event) => (
            <TimetableEventCard
              key={event.id}
              event={event}
              conflicting={conflictIds.includes(event.id)}
              onSelect={(selected) => {
                setExpanded(null);
                onSelect(selected);
              }}
            />
          ))}
        </div>
      </Modal>
    </div>
  );
}
