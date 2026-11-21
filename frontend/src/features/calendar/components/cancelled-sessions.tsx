'use client';
import type { CalendarWorkspaceState } from '@/features/calendar/hooks/useCalendarWorkspace';
import { api } from '@/lib/api';
import { formatDate } from '@/domain/learning-goals/goals';
type Props = Pick<
  CalendarWorkspaceState,
  | 'eventsError'
  | 'cancelledEvents'
  | 'days'
  | 'working'
  | 'setWorking'
  | 'setError'
  | 'notify'
  | 'reload'
>;
export function CancelledSessions({
  eventsError,
  cancelledEvents,
  days,
  working,
  setWorking,
  setError,
  notify,
  reload,
}: Props) {
  return (
    <>
      {!eventsError && cancelledEvents.some((e) => days.includes(e.date)) && (
        <section
          className="calendar-cancelled-list"
          aria-label="Buổi học đã hủy"
        >
          <h3>Buổi học đã hủy</h3>
          <p className="field-help">
            Chỉ hủy buổi trên lịch; xác nhận nhóm lớp vẫn giữ nguyên.
          </p>
          {cancelledEvents
            .filter((e) => days.includes(e.date))
            .map((event) => (
              <div key={event.id}>
                <span>
                  {event.importedClass?.code ?? event.title} ·{' '}
                  {formatDate(event.date)} · {event.start}–{event.end}
                </span>
                <button
                  className="button secondary"
                  disabled={working}
                  aria-label={`Khôi phục buổi học ${event.importedClass?.code ?? event.title} ngày ${event.date}`}
                  onClick={async () => {
                    setWorking(true);
                    setError('');
                    try {
                      await api(
                        `/events/${event.seriesId ?? event.id}/exceptions/${event.occurrenceDate ?? event.date}`,
                        'DELETE',
                      );
                      notify(
                        'Đã khôi phục buổi học; xác nhận nhóm không thay đổi.',
                      );
                      await reload();
                    } catch (issue) {
                      setError(
                        issue instanceof Error
                          ? issue.message
                          : 'Không khôi phục được buổi học.',
                      );
                    } finally {
                      setWorking(false);
                    }
                  }}
                >
                  Khôi phục buổi học
                </button>
              </div>
            ))}
        </section>
      )}
    </>
  );
}
