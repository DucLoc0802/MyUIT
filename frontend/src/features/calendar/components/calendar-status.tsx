'use client';
import type { CalendarWorkspaceState } from '@/features/calendar/hooks/useCalendarWorkspace';
import { shiftDate } from '@/domain/learning-goals/goals';
import { Info } from 'lucide-react';
type Props = Pick<
  CalendarWorkspaceState,
  | 'eventsError'
  | 'loadEvents'
  | 'start'
  | 'count'
  | 'eventsLoading'
  | 'eventsWarnings'
  | 'conflictIds'
  | 'eventConflicts'
  | 'events'
  | 'tab'
  | 'teaching'
  | 'activities'
  | 'days'
>;
export function CalendarStatus({
  eventsError,
  loadEvents,
  start,
  count,
  eventsLoading,
  eventsWarnings,
  conflictIds,
  eventConflicts,
  events,
  tab,
  teaching,
  activities,
  days,
}: Props) {
  return (
    <>
      {eventsError && (
        <div className="warning-callout" role="alert">
          {eventsError}
          <button
            className="button secondary"
            onClick={() =>
              loadEvents(start, shiftDate(start, count - 1)).catch(() => {})
            }
          >
            Thử tải lại lịch
          </button>
        </div>
      )}
      {eventsLoading && (
        <p role="status" className="loading-inline">
          Đang tải lịch…
        </p>
      )}
      {eventsWarnings.map((message) => (
        <p className="warning-callout" key={message} role="alert">
          {message} Bản gốc vẫn được giữ; các sự kiện khác tiếp tục hiển thị.
        </p>
      ))}
      {!eventsError && conflictIds.length > 0 && (
        <p className="warning-callout">
          <Info size={16} />
          Có sự kiện trùng giờ giữa các lịch. Không sự kiện nào bị tự động thay
          đổi.
        </p>
      )}
      {!eventsError && eventConflicts.length > 0 && (
        <details className="warning-callout">
          <summary>Xem các khoảng giờ bị trùng</summary>
          {eventConflicts.slice(0, 30).map((c) => {
            const a = events.find((e) => e.id === c.first),
              b = events.find((e) => e.id === c.second);
            return a && b ? (
              <p key={`${a.id}:${b.id}`}>
                {a.date}: {a.title} ({a.start}–{a.end}) trùng {b.title} (
                {b.start}–{b.end}).
              </p>
            ) : null;
          })}
        </details>
      )}
      {events.some((e) => e.endUnknown) && (
        <p className="warning-callout">
          Có sự kiện chưa rõ giờ kết thúc; chưa đủ dữ liệu để kiểm tra toàn bộ
          xung đột.
        </p>
      )}
      {!eventsError &&
        !eventsLoading &&
        !(tab === 'teaching' ? teaching : activities).some((e) =>
          days.includes(e.date),
        ) && (
          <p className="calendar-empty" role="status">
            {tab === 'teaching'
              ? 'Chưa có buổi học trong khoảng thời gian này.'
              : 'Chưa có hoạt động nào. Hãy thêm lịch thi, deadline hoặc sự kiện cá nhân.'}
          </p>
        )}
    </>
  );
}
