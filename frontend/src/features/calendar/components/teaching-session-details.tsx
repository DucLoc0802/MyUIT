'use client';
import { ClassroomMapLink } from '@/features/campus/classroom-map-link';
import { Modal } from '@/components/ui';
import type { CalendarWorkspaceState } from '@/features/calendar/hooks/useCalendarWorkspace';
import { categoryLabels } from '@/features/calendar/model/calendar-view.model';
import { formatDate } from '@/domain/learning-goals/goals';
import { periodLabel } from '@/domain/timetable/semester-timetable';
import { Clock3, MapPin, Pencil, Repeat2 } from 'lucide-react';
type Props = Pick<
  CalendarWorkspaceState,
  | 'selected'
  | 'working'
  | 'setSelected'
  | 'user'
  | 'conflictIds'
  | 'error'
  | 'mode'
  | 'setCancelTarget'
  | 'setError'
  | 'setLifecycleTarget'
  | 'openEvent'
  | 'loadSeries'
>;
export function TeachingSessionDetails({
  selected,
  working,
  setSelected,
  user,
  conflictIds,
  error,
  mode,
  setCancelTarget,
  setError,
  setLifecycleTarget,
  openEvent,
  loadSeries,
}: Props) {
  return (
    <>
      {selected && (
        <Modal
          open
          onOpenChange={(open) => {
            if (!open && !working) setSelected(null);
          }}
          title="Chi tiết sự kiện"
          pending={working}
          description={`${formatDate(selected.date, { year: 'numeric' })} · ${selected.importedClass ? 'Lớp học UIT từ tệp nhập' : categoryLabels[selected.category]}`}
        >
          <div className="event-details form-stack">
            <h2>{selected.title}</h2>
            <p>
              <Clock3 size={17} />
              {selected.start} – {selected.end} ·{' '}
              {selected.timezone ?? user?.timezone ?? 'Asia/Ho_Chi_Minh'}
            </p>
            <p>
              <MapPin size={17} />
              {selected.location || 'Chưa có địa điểm'}
            </p>
            <p className="preserve-lines">
              {selected.description || 'Chưa có mô tả.'}
            </p>
            {selected.importedClass && (
              <div className="info-callout">
                <span>
                  {selected.importedClass.code} · {selected.importedClass.name}{' '}
                  · {selected.importedClass.format}
                  <br />
                  {selected.importedClass.periods.length > 0 && (
                    <>
                      {periodLabel(selected.importedClass.periods)} · Theo tệp
                      nguồn
                      <br />
                    </>
                  )}
                  Giảng viên:{' '}
                  {selected.importedClass.lecturer || 'Chưa có thông tin'}
                  <br />
                  Thông tin môn từ tệp UIT; ngày, giờ và phòng hiện tại theo sự
                  kiện đã lưu.
                </span>
              </div>
            )}
            {selected.importedClass?.confirmation && (
              <p className="info-callout">
                {selected.importedClass.confirmation.state === 'confirmed'
                  ? 'Nhóm được tự xác nhận trong MyUIT. Đây không phải xác minh đăng ký của trường.'
                  : selected.importedClass.confirmation.state === 'retained'
                    ? 'Lịch được giữ sau khi hủy xác nhận. Những buổi này không còn thể hiện xác nhận của phương án đã hủy.'
                    : 'Lịch nhập dự kiến, chưa gắn với xác nhận nhóm trong MyUIT.'}
              </p>
            )}
            {!!selected.weekdays?.length && (
              <p className="info-callout">
                <Repeat2 size={17} />
                Lặp hằng tuần · Lần diễn ra ngày {formatDate(selected.date)}
                {selected.recurrenceEnd
                  ? ` · Đến ${formatDate(selected.recurrenceEnd.slice(0, 10))}`
                  : ''}
              </p>
            )}
            {conflictIds.includes(selected.id) && (
              <p className="warning-callout">
                Sự kiện này trùng giờ với hoạt động khác.
              </p>
            )}
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <ClassroomMapLink room={selected.location} />
            <div className="event-scope-actions">
              {mode === 'api' && selected.importedClass && (
                <button
                  className="button secondary"
                  disabled={working}
                  onClick={() => {
                    setCancelTarget(selected);
                    setSelected(null);
                    setError('');
                  }}
                >
                  Hủy buổi học này
                </button>
              )}
              {selected.importedClass?.confirmation?.groups.map((group) => (
                <button
                  className="button danger-text"
                  disabled={working}
                  key={group.id}
                  onClick={() => {
                    setLifecycleTarget({
                      planId: group.planId,
                      kind: 'group',
                      groupId: group.id,
                    });
                    setSelected(null);
                  }}
                >
                  Gỡ lịch nhóm lớp · {group.planTitle}
                </button>
              ))}
              <button
                className="button primary"
                disabled={working}
                onClick={() => {
                  setSelected(null);
                  openEvent(selected);
                }}
              >
                <Pencil size={16} />
                {selected.weekdays?.length
                  ? 'Sửa lần diễn ra này'
                  : 'Chỉnh sửa sự kiện'}
              </button>
              {mode === 'api' && !!selected.weekdays?.length && (
                <>
                  <button
                    className="button secondary"
                    disabled={working}
                    onClick={() => loadSeries(selected, true)}
                  >
                    Sửa cả chuỗi
                  </button>
                  <button
                    className="button secondary"
                    disabled={working}
                    onClick={() => loadSeries(selected, false)}
                  >
                    Các lần đã điều chỉnh / hủy
                  </button>
                </>
              )}
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
