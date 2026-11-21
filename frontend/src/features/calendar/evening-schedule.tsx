'use client';
import { useState, type CSSProperties } from 'react';
import { Moon, Plus } from 'lucide-react';
import type { CalendarEvent } from '../../domain/calendar/calendar-event.types.ts';
import { eveningDays } from '@/domain/timetable/evening-schedule';
import { shortDate, weekdayName } from '@/domain/timetable/personal-timetable';
import { Modal } from '../../components/ui';
import { TimetableEventCard } from './timetable-event-card';
import './styles/evening-schedule.css';

export function EveningSchedule({
  days,
  events,
  axisWidth,
  conflictIds = [],
  onSelect,
  onCreate,
}: {
  days: string[];
  events: CalendarEvent[];
  axisWidth: number | string;
  conflictIds?: string[];
  onSelect: (event: CalendarEvent) => void;
  onCreate?: (date?: string) => void;
}) {
  const entries = eveningDays(events, days);
  const [list, setList] = useState<string | null>(null);
  const opened = list && eveningDays(events, [list])[0];
  return (
    <section
      className="evening-section"
      aria-label="Buổi tối"
      style={
        {
          '--evening-axis':
            typeof axisWidth === 'number' ? `${axisWidth}px` : axisWidth,
        } as CSSProperties
      }
    >
      <header className="evening-heading">
        <div>
          <h3>
            <Moon size={17} aria-hidden="true" />
            Buổi tối · Sau 18:00
          </h3>
          <p>
            Gồm cả hoạt động bắt đầu trước 18:00 và kéo dài sang buổi tối. Mỗi
            sự kiện hiển thị một lần, theo giờ thực tế.
          </p>
        </div>
        {onCreate && (
          <button className="button secondary-blue" onClick={() => onCreate()}>
            <Plus size={15} aria-hidden="true" />
            Thêm hoạt động buổi tối
          </button>
        )}
      </header>
      <table className="evening-table">
        <caption className="sr-only">
          Hai hàng hoạt động buổi tối, cùng thứ tự ngày với bảng phía trên.
        </caption>
        <colgroup>
          <col style={{ width: axisWidth }} />
          {days.map((date) => (
            <col key={date} />
          ))}
        </colgroup>
        <tbody>
          {[0, 1].map((row) => (
            <tr key={row}>
              <td className="evening-axis" aria-hidden="true" />
              {entries.map((day) => {
                const event = day.visible[row];
                return (
                  <td
                    key={day.date}
                    data-date={day.date}
                    aria-label={`${weekdayName(day.date)} ${shortDate(day.date)}`}
                  >
                    {event ? (
                      <TimetableEventCard
                        event={event}
                        className="evening-card"
                        availablePeriods={1.8}
                        conflicting={conflictIds.includes(event.id)}
                        onSelect={onSelect}
                      />
                    ) : onCreate ? (
                      <button
                        className="evening-empty"
                        onClick={() => onCreate(day.date)}
                        aria-label={`Thêm hoạt động buổi tối ngày ${day.date}`}
                      >
                        <Plus size={14} aria-hidden="true" />
                        <span>Thêm</span>
                      </button>
                    ) : (
                      <span className="evening-empty" aria-hidden="true">
                        —
                      </span>
                    )}
                    {row === 1 && day.remaining.length > 0 && (
                      <button
                        className="evening-more"
                        aria-label={`Xem thêm ${day.remaining.length} hoạt động buổi tối ngày ${day.date}`}
                        onClick={() => setList(day.date)}
                      >
                        +{day.remaining.length} hoạt động
                      </button>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <Modal
        open={!!list}
        onOpenChange={(open) => {
          if (!open) setList(null);
        }}
        title={`Hoạt động buổi tối · ${list ? `${weekdayName(list)} ${shortDate(list)}` : ''}`}
        description="Tất cả hoạt động trong ngày, giữ nguyên giờ và địa điểm đã lưu."
      >
        <div className="evening-overflow-list">
          {opened &&
            opened.all.map((event) => (
              <TimetableEventCard
                key={event.id}
                event={event}
                conflicting={conflictIds.includes(event.id)}
                onSelect={(selected) => {
                  setList(null);
                  onSelect(selected);
                }}
              />
            ))}
        </div>
      </Modal>
    </section>
  );
}
