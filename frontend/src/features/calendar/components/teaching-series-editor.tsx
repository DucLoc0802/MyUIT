'use client';
import { Modal } from '@/components/ui';
import type { CalendarWorkspaceState } from '@/features/calendar/hooks/useCalendarWorkspace';
import { api } from '@/lib/api';
import { formatDate, shiftDate } from '@/domain/learning-goals/goals';
import { RotateCcw } from 'lucide-react';
type Props = Pick<
  CalendarWorkspaceState,
  | 'series'
  | 'working'
  | 'setSeries'
  | 'setWorking'
  | 'setError'
  | 'loadEvents'
  | 'start'
  | 'count'
  | 'error'
>;
export function TeachingSeriesEditor({
  series,
  working,
  setSeries,
  setWorking,
  setError,
  loadEvents,
  start,
  count,
  error,
}: Props) {
  return (
    <>
      {series && (
        <Modal
          open
          onOpenChange={(open) => {
            if (!open && !working) setSeries(null);
          }}
          title="Điều chỉnh lịch lặp"
          pending={working}
          description={series.title}
        >
          <div className="form-stack">
            <p>
              Khôi phục sẽ bỏ thay đổi của ngày đã chọn và dùng lại giờ, tên,
              địa điểm của lịch gốc.
            </p>
            {series.exceptions.length ? (
              series.exceptions.map((exception) => (
                <div className="exception-row" key={exception.date}>
                  <span>
                    {formatDate(exception.date.slice(0, 10), {
                      year: 'numeric',
                    })}{' '}
                    · {exception.cancelled ? 'Đã hủy' : 'Đã điều chỉnh'}
                  </span>
                  <button
                    className="button secondary"
                    disabled={working}
                    onClick={async () => {
                      setWorking(true);
                      setError('');
                      try {
                        await api(
                          `/events/${series.id}/exceptions/${exception.date.slice(0, 10)}`,
                          'DELETE',
                        );
                        setSeries({
                          ...series,
                          exceptions: series.exceptions.filter(
                            (e) => e.date !== exception.date,
                          ),
                        });
                        await loadEvents(start, shiftDate(start, count - 1));
                      } catch (issue) {
                        setError(
                          issue instanceof Error
                            ? issue.message
                            : 'Không thể khôi phục.',
                        );
                      } finally {
                        setWorking(false);
                      }
                    }}
                  >
                    <RotateCcw size={15} />
                    Khôi phục
                  </button>
                </div>
              ))
            ) : (
              <p className="muted">
                Chưa có lần diễn ra nào được điều chỉnh hoặc hủy.
              </p>
            )}
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
