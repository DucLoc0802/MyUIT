'use client';
import { useEffect, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import type {
  ConfirmationImpact,
  LifecycleResult,
  LifecycleTarget,
} from '@/domain/registration-plans/registration-lifecycle';
import { Modal } from '../../components/ui';
import { useApp } from '../../shell/app-shell/app-provider';
import './styles/confirmation-management.css';
export function ConfirmationManagementDialog({
  target,
  onClose,
  onComplete,
}: {
  target: LifecycleTarget;
  onClose: () => void;
  onComplete: (result: LifecycleResult) => Promise<void>;
}) {
  const { notify } = useApp();
  const [impact, setImpact] = useState<ConfirmationImpact | null>(null),
    [error, setError] = useState(''),
    [loading, setLoading] = useState(true),
    [acting, setActing] = useState(false),
    [retry, setRetry] = useState(0),
    [choice, setChoice] = useState<'keep' | 'remove' | null>(null);
  useEffect(() => {
    let active = true;
    const query = new URLSearchParams({
      scope: target.kind === 'delete' ? 'delete' : 'revoke',
      ...(target.groupId ? { groupId: target.groupId } : {}),
    });
    api<ConfirmationImpact>(
      `/registration-plans/${target.planId}/confirmation-impact?${query}`,
    )
      .then((value) => {
        if (active) setImpact(value);
      })
      .catch((issue) => {
        if (active)
          setError(
            issue instanceof Error
              ? issue.message
              : 'Không tải được ảnh hưởng của thao tác.',
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [target.planId, target.groupId, target.kind, retry]);
  const title =
    target.kind === 'delete'
      ? 'Xóa phương án?'
      : target.kind === 'reset'
        ? 'Reset toàn bộ xác nhận?'
        : 'Hủy xác nhận nhóm lớp?';
  async function submit() {
    if (!impact || acting) return;
    setActing(true);
    setError('');
    try {
      const body = {
        ...(target.groupId ? { groupId: target.groupId } : {}),
        calendarAction: choice ?? undefined,
        acknowledged: true,
        expectedRevision: impact.revision,
      };
      let result: LifecycleResult;
      if (target.kind === 'delete') {
        await api(`/registration-plans/${target.planId}`, 'DELETE', body);
        result = { planDeleted: true };
      } else
        result = await api<LifecycleResult>(
          `/registration-plans/${target.planId}/revoke-confirmation`,
          'POST',
          body,
        );
      notify(
        target.kind === 'delete'
          ? 'Đã xóa phương án theo lựa chọn giữ/gỡ lịch.'
          : choice === 'remove'
            ? 'Đã hủy xác nhận và gỡ các lịch không dùng chung.'
            : 'Đã hủy xác nhận; các buổi học được giữ trong lịch.',
      );
      await onComplete(result);
    } catch (issue) {
      setError(
        issue instanceof Error
          ? issue.message
          : 'Không cập nhật được xác nhận.',
      );
      if (issue instanceof ApiError && issue.status === 409) {
        setImpact(null);
        setChoice(null);
      }
    } finally {
      setActing(false);
    }
  }
  return (
    <Modal
      open
      title={title}
      pending={acting}
      onOpenChange={(open) => {
        if (!open && !acting) onClose();
      }}
      description={
        target.kind === 'group'
          ? 'Bạn muốn hủy xác nhận nhóm lớp này trong MyUIT? Việc này không ảnh hưởng đến kết quả đăng ký học phần trên hệ thống trường.'
          : 'Thao tác chỉ thay đổi dữ liệu trong MyUIT, không ảnh hưởng kết quả đăng ký trên hệ thống trường.'
      }
    >
      <div className="form-stack">
        {loading && (
          <p role="status">Đang kiểm tra nhóm lớp và lịch liên kết…</p>
        )}
        {impact && (
          <>
            <strong>{impact.planTitle}</strong>
            <p>
              {impact.confirmedGroups} nhóm đã xác nhận ·{' '}
              {impact.calendarSeries} lịch liên kết.
            </p>
            {impact.sections.length > 0 && (
              <ul className="confirmation-sections">
                {[
                  ...new Map(impact.sections.map((s) => [s.code, s])).values(),
                ].map((s) => (
                  <li key={s.code}>{s.title}</li>
                ))}
              </ul>
            )}
            {target.kind !== 'delete' && (
              <p>
                Các lớp dự kiến vẫn được giữ trong phương án để bạn tiếp tục
                chỉnh sửa.
              </p>
            )}
            {impact.sharedSeries > 0 && (
              <p className="warning-callout">
                {impact.sharedSeries} lịch còn được nhóm/phương án khác giữ liên
                kết sẽ được bảo vệ, kể cả khi chọn gỡ lịch.
              </p>
            )}
            {impact.requiresChoice ? (
              <fieldset className="confirmation-options">
                <legend>Xử lý lịch liên kết</legend>
                <label className="checkbox-label">
                  <input
                    type="radio"
                    name="confirmation-calendar-action"
                    value="keep"
                    checked={choice === 'keep'}
                    disabled={acting}
                    onChange={() => setChoice('keep')}
                  />
                  <span>Giữ các buổi học trong Lịch của tôi</span>
                </label>
                <p className="field-help">
                  Lịch giữ lại có thông tin nguồn và trạng thái riêng; không còn
                  được coi là xác nhận của phương án này.
                </p>
                <label className="checkbox-label">
                  <input
                    type="radio"
                    name="confirmation-calendar-action"
                    value="remove"
                    checked={choice === 'remove'}
                    disabled={acting}
                    onChange={() => setChoice('remove')}
                  />
                  <span>Gỡ các buổi học khỏi Lịch của tôi</span>
                </label>
                <p className="field-help">
                  Gỡ {impact.removableSeries} lịch của các nhóm bị tác động, kể
                  cả buổi đã chỉnh sửa. Các hoạt động cá nhân khác được giữ
                  nguyên.
                </p>
              </fieldset>
            ) : (
              <p>
                {target.kind === 'delete'
                  ? 'Phương án không có lịch liên kết. Sự kiện cá nhân không bị xóa.'
                  : 'Không còn nhóm đã xác nhận để hủy/reset.'}
              </p>
            )}
          </>
        )}
        {error && (
          <div role="alert" className="form-error">
            {error}
            <button
              className="button secondary"
              disabled={acting || loading}
              onClick={() => {
                setLoading(true);
                setError('');
                setImpact(null);
                setChoice(null);
                setRetry((n) => n + 1);
              }}
            >
              Tải lại ảnh hưởng
            </button>
          </div>
        )}
        <div className="form-actions">
          <button
            className="button secondary"
            disabled={acting}
            onClick={onClose}
          >
            Quay lại
          </button>
          <button
            className="button danger"
            disabled={
              acting ||
              loading ||
              !impact ||
              (impact.requiresChoice && !choice) ||
              (target.kind !== 'delete' && !impact.confirmedGroups)
            }
            onClick={() => void submit()}
          >
            {acting
              ? 'Đang cập nhật…'
              : target.kind === 'delete'
                ? 'Xác nhận xóa phương án'
                : target.kind === 'reset'
                  ? 'Xác nhận reset'
                  : 'Xác nhận hủy'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
