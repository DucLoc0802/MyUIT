'use client';
import { SemesterTimetable } from '@/features/registration/semester-timetable';
import type { RegistrationWorkspaceState } from '@/features/registration/hooks/useRegistrationWorkspace';
import { FolderOpen, Info, Save, TriangleAlert } from 'lucide-react';
type Props = Pick<
  RegistrationWorkspaceState,
  | 'busy'
  | 'setComparisonOpen'
  | 'setSavedOpen'
  | 'plans'
  | 'codes'
  | 'title'
  | 'dirty'
  | 'planId'
  | 'savePlan'
  | 'scheduleLoading'
  | 'source'
  | 'scheduleError'
  | 'setScheduleRetry'
  | 'chosen'
  | 'events'
  | 'conflictIds'
  | 'imported'
  | 'previewLoading'
  | 'previewError'
  | 'previewErrorKey'
  | 'selectionKey'
  | 'setPreviewRetry'
  | 'currentPreview'
  | 'sectionValidation'
>;
export function RegistrationTimetable({
  busy,
  setComparisonOpen,
  setSavedOpen,
  plans,
  codes,
  title,
  dirty,
  planId,
  savePlan,
  scheduleLoading,
  source,
  scheduleError,
  setScheduleRetry,
  chosen,
  events,
  conflictIds,
  imported,
  previewLoading,
  previewError,
  previewErrorKey,
  selectionKey,
  setPreviewRetry,
  currentPreview,
  sectionValidation,
}: Props) {
  return (
    <>
      <section
        className="planner-calendar"
        id="planner-calendar"
        aria-label="Lịch xem trước của phương án"
      >
        <div
          className="planner-preview-toolbar"
          role="region"
          aria-label="Lưu và xác nhận phương án"
        >
          <div className="planner-save-reminders">
            <p className="planner-save-reminder">
              <TriangleAlert size={19} aria-hidden="true" />
              <strong>
                Nhớ lưu lại phương án để reload trang không bị mất
              </strong>
            </p>
            <p className="planner-confirm-reminder">
              <Info size={19} aria-hidden="true" />
              <strong>
                Xác nhận các môn học đã đăng ký được có thể xuất hiện trong thời
                khóa biểu
              </strong>
            </p>
            <p className="planner-persistence-note">
              Lựa chọn tạm được giữ trong bản nháp của phiên. Lưu phương án tạo
              bản lưu trên thiết bị. Bảng dưới chỉ xem trước; sau khi đăng ký ở
              UIT, hãy xác nhận lớp trong phương án đã lưu để thêm vào Lịch của
              tôi. MyUIT không đăng ký học phần thay bạn.
            </p>
          </div>
          <div className="planner-toolbar-actions">
            <button
              className="button secondary"
              disabled={busy}
              onClick={() => setComparisonOpen(true)}
            >
              So sánh phương án
            </button>
            <button
              className="button secondary"
              disabled={busy}
              onClick={() => setSavedOpen(true)}
            >
              <FolderOpen size={16} />
              Phương án đã lưu ({plans.length})
            </button>
            <button
              className="button primary"
              disabled={
                busy || !codes.length || !title.trim() || (!dirty && !!planId)
              }
              onClick={() => void savePlan()}
            >
              <Save size={16} />
              {busy ? 'Đang lưu…' : 'Lưu phương án'}
            </button>
          </div>
        </div>
        <div className="planner-calendar-heading">
          <div>
            <h2>Thời khóa biểu học kỳ</h2>
            <p>Xem lịch các lớp đã chọn theo ngày trong học kỳ.</p>
          </div>
          <span className="planner-calendar-count">
            {codes.length} lớp đã chọn
          </span>
        </div>
        {scheduleLoading && source === 'imported' && (
          <p role="status">Đang tải các buổi học từ tệp…</p>
        )}
        {scheduleError && source === 'imported' && (
          <div role="alert" className="planner-error">
            {scheduleError}
            <button
              className="button secondary"
              onClick={() => setScheduleRetry((v) => v + 1)}
            >
              Tải lại lịch nguồn
            </button>
          </div>
        )}
        {!codes.length && (
          <p className="semester-empty-hint">
            Chọn lớp để xem lịch ngay. Chưa lưu và chưa thêm lớp vào lịch cá
            nhân.
          </p>
        )}
        <SemesterTimetable
          sections={chosen}
          events={events}
          conflictIds={conflictIds}
        />
        <div className="planner-feedback" aria-live="polite">
          {chosen.some((s) => s.scheduleStatus !== 'fixed') && (
            <p>Có lớp chưa có giờ · chưa kiểm tra trùng đầy đủ.</p>
          )}
          {imported?.localSource && (
            <p>
              Danh mục đã lưu trên thiết bị. Bấm Lưu phương án để giữ lựa chọn
              lớp. Xung đột ở đây được kiểm tra giữa các lớp đã chọn; xem Lịch
              của tôi để đối chiếu thêm với các hoạt động cá nhân.
            </p>
          )}
          {codes.length > 0 && previewLoading && !imported?.localSource ? (
            <p>Đang kiểm tra xung đột toàn học kỳ…</p>
          ) : previewError && previewErrorKey === selectionKey ? (
            <p className="form-error">
              {previewError}
              <button
                className="text-link"
                onClick={() => setPreviewRetry((v) => v + 1)}
              >
                Thử kiểm tra lại
              </button>
            </p>
          ) : (
            currentPreview && (
              <p
                className={
                  currentPreview.conflicts.length
                    ? 'planner-conflict-label'
                    : ''
                }
              >
                {currentPreview.conflicts.length
                  ? `Có ${currentPreview.conflicts.length} xung đột trong toàn kỳ`
                  : 'Không phát hiện trùng giờ ở các buổi đã có lịch.'}
              </p>
            )
          )}
          {!!sectionValidation?.issues.length && (
            <div className="planner-link-warning">
              <strong>Phương án chưa đủ điều kiện LT/TH</strong>
              {sectionValidation.issues.map((issue, i) => (
                <p key={i}>{issue.message}</p>
              ))}
              <p>
                Vẫn có thể lưu bản nháp; cần sửa trước khi xác nhận các nhóm
                này.
              </p>
            </div>
          )}
          {currentPreview && currentPreview.conflicts.length > 0 && (
            <details>
              <summary>Xem các xung đột</summary>
              {currentPreview.conflicts.slice(0, 8).map((c, i) => (
                <p key={i}>
                  {c.date} · {c.firstTitle ?? 'Lớp đã chọn'} /{' '}
                  {c.secondTitle ?? 'Lớp đã chọn'}
                </p>
              ))}
            </details>
          )}
        </div>
      </section>
    </>
  );
}
