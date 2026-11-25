'use client';
import { useState } from 'react';
import { type Goal, validateGoal } from '@/domain/learning-goals/goals';
import { defaultNewGoal, useApp } from '../../shell/app-shell/app-provider';
import { Modal, ValidatedForm } from '../../components/ui';
import { useUpdateBlocker } from '../../shell/pwa/use-update-blocker';
export function GoalForm({
  goal,
  onClose,
}: {
  goal: Goal | null;
  onClose: () => void;
}) {
  const { today, saveGoal, busy } = useApp();
  const [draft, setDraft] = useState(() => goal ?? defaultNewGoal(today));
  const [error, setError] = useState('');
  const [statusChanged, setStatusChanged] = useState(false);
  const [originalDraft] = useState(() => JSON.stringify(draft));
  useUpdateBlocker(busy || JSON.stringify(draft) !== originalDraft);
  return (
    <Modal
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={goal ? 'Chỉnh sửa mục tiêu' : 'Một mục tiêu mới'}
      description="Tự chọn điều bạn muốn học. MyUIT giúp bạn ghi lại hành trình mỗi ngày."
    >
      <ValidatedForm
        className="form-stack"
        onSubmit={async (event) => {
          event.preventDefault();
          const issue = validateGoal(draft);
          if (issue) {
            setError(issue);
            return;
          }
          const saved = await saveGoal(
            { ...draft, title: draft.title.trim() },
            statusChanged,
          );
          if (saved) onClose();
        }}
      >
        <label>
          Tên mục tiêu <span className="required">*</span>
          <input
            required
            maxLength={120}
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            placeholder="Ví dụ: Học Java & Spring Boot"
          />
        </label>
        <label>
          Mô tả <span className="muted">(không bắt buộc)</span>
          <textarea
            rows={3}
            maxLength={2000}
            value={draft.description}
            onChange={(e) =>
              setDraft({ ...draft, description: e.target.value })
            }
            placeholder="Bạn muốn tập trung vào điều gì?"
          />
        </label>
        <div className="form-row">
          <label>
            Ngày bắt đầu
            <input
              type="date"
              required
              value={draft.startDate}
              onChange={(e) =>
                setDraft({ ...draft, startDate: e.target.value })
              }
            />
          </label>
          <label>
            Ngày kết thúc
            <input
              type="date"
              required
              min={draft.startDate}
              value={draft.endDate}
              onChange={(e) => setDraft({ ...draft, endDate: e.target.value })}
            />
          </label>
        </div>
        {goal && (
          <label>
            Trạng thái
            <select
              value={draft.status}
              onChange={(e) => {
                const status = e.target.value;
                if (
                  status === 'archived' ||
                  (status === 'active' && goal.status !== 'completed')
                ) {
                  setDraft({ ...draft, status });
                  setStatusChanged(true);
                }
              }}
            >
              {goal.status === 'completed' ? (
                <option value="completed">Đã hoàn thành</option>
              ) : (
                <option value="active">Đang học</option>
              )}
              <option value="archived">Đã lưu trữ</option>
            </select>
          </label>
        )}
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={draft.reminder}
            disabled={goal?.status === 'completed'}
            onChange={(e) => setDraft({ ...draft, reminder: e.target.checked })}
          />
          <span>
            Nhắc học trong ứng dụng
            <span className="field-help">
              Hiển thị khi mở ứng dụng, không gửi thông báo nền.
              {goal?.status === 'completed'
                ? ' Mục tiêu đã hoàn thành không nhận nhắc học.'
                : ''}
            </span>
          </span>
        </label>
        {error && (
          <p role="alert" className="form-error">
            {error}
          </p>
        )}
        <div className="form-actions">
          <button type="button" className="button secondary" onClick={onClose}>
            Hủy
          </button>
          <button className="button primary" type="submit" disabled={busy}>
            {goal ? 'Lưu thay đổi' : 'Tạo mục tiêu'}
          </button>
        </div>
      </ValidatedForm>
    </Modal>
  );
}
