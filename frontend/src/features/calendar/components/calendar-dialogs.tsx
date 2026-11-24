'use client';
import { ConfirmationManagementDialog } from '@/features/registration/confirmation-management-dialog';
import { Modal } from '@/components/ui';
import { WeeklyEventEditor } from '@/features/calendar/weekly-event-editor';
import type { CalendarWorkspaceState } from '@/features/calendar/hooks/useCalendarWorkspace';
import { api } from '@/lib/api';
import { formatDate, shiftDate } from '@/domain/learning-goals/goals';
type Props = Pick<
  CalendarWorkspaceState,
  | 'lifecycleTarget'
  | 'setLifecycleTarget'
  | 'reload'
  | 'setError'
  | 'cancelTarget'
  | 'working'
  | 'setCancelTarget'
  | 'error'
  | 'setWorking'
  | 'notify'
  | 'draft'
  | 'busy'
  | 'setDraft'
  | 'existing'
  | 'mode'
  | 'events'
  | 'setSelected'
  | 'loadEvents'
  | 'start'
  | 'count'
>;
export function CalendarDialogs({
  lifecycleTarget,
  setLifecycleTarget,
  reload,
  setError,
  cancelTarget,
  working,
  setCancelTarget,
  error,
  setWorking,
  notify,
  draft,
  busy,
  setDraft,
  existing,
  mode,
  events,
  setSelected,
  loadEvents,
  start,
  count,
}: Props) {
  return (
    <>
      {lifecycleTarget && (
        <ConfirmationManagementDialog
          key={`${lifecycleTarget.planId}:${lifecycleTarget.groupId}`}
          target={lifecycleTarget}
          onClose={() => setLifecycleTarget(null)}
          onComplete={async () => {
            setLifecycleTarget(null);
            try {
              await reload();
            } catch {
              setError(
                'Đã cập nhật nhóm. Vui lòng tải lại lịch để xem trạng thái mới.',
              );
            }
          }}
        />
      )}
      <Modal
        open={!!cancelTarget}
        pending={working}
        title="Hủy buổi học này?"
        description="Chỉ ẩn lần diễn ra này khỏi lịch, không hủy xác nhận nhóm LT/TH và không thay đổi đăng ký trên hệ thống trường."
        onOpenChange={(open) => {
          if (!open && !working) setCancelTarget(null);
        }}
      >
        {cancelTarget && (
          <div className="form-stack">
            <p>{cancelTarget.title}</p>
            <p>
              {formatDate(cancelTarget.date)} · {cancelTarget.start}–
              {cancelTarget.end}
            </p>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <div className="form-actions">
              <button
                className="button secondary"
                disabled={working}
                onClick={() => setCancelTarget(null)}
              >
                Quay lại
              </button>
              <button
                className="button danger"
                disabled={working}
                onClick={async () => {
                  setWorking(true);
                  setError('');
                  try {
                    await api(
                      `/events/${cancelTarget.seriesId ?? cancelTarget.id}/exceptions/${cancelTarget.occurrenceDate ?? cancelTarget.date}`,
                      'PUT',
                      { cancelled: true },
                    );
                    setCancelTarget(null);
                    notify(
                      'Đã hủy riêng buổi học; xác nhận nhóm vẫn được giữ.',
                    );
                    try {
                      await reload();
                    } catch {
                      setError('Đã hủy buổi học. Vui lòng tải lại lịch.');
                    }
                  } catch (issue) {
                    setError(
                      issue instanceof Error
                        ? issue.message
                        : 'Không hủy được buổi học.',
                    );
                  } finally {
                    setWorking(false);
                  }
                }}
              >
                {working ? 'Đang cập nhật…' : 'Xác nhận hủy buổi học'}
              </button>
            </div>
          </div>
        )}
      </Modal>
      {draft && (
        <Modal
          open
          pending={working}
          onOpenChange={(open) => {
            if (!open && !busy && !working) setDraft(null);
          }}
          title={
            existing
              ? draft.editOccurrence
                ? 'Sửa lần diễn ra'
                : 'Chỉnh sửa sự kiện'
              : 'Thêm buổi học'
          }
          description={
            mode === 'demo'
              ? 'Sự kiện minh họa được lưu trong bộ nhớ phiên.'
              : 'Buổi học được lưu trên thiết bị. Trùng giờ có cảnh báo và vẫn được phép lưu.'
          }
        >
          <WeeklyEventEditor
            key={draft.id}
            draft={draft}
            existing={existing}
            events={events}
            onBusyChange={setWorking}
            onClose={() => setDraft(null)}
            onManage={() => {
              setSelected(draft);
              setDraft(null);
            }}
            onSaved={async () => {
              setDraft(null);
              if (mode === 'api')
                await loadEvents(start, shiftDate(start, count - 1)).catch(() =>
                  notify(
                    'Đã lưu thay đổi. Hãy tải lại lịch để cập nhật danh sách.',
                  ),
                );
            }}
          />
        </Modal>
      )}
    </>
  );
}
