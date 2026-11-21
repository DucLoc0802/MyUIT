'use client';
import { useEffect, useRef, useState } from 'react';
import { CircleCheck } from 'lucide-react';
import { confirmationOptions } from '@/domain/registration-plans/confirmation-options';
import { selectionValidation } from '@/domain/timetable/section-groups';
import type { PlannerSection, SavedPlan } from '@/domain/registration-plans/registration-planner';
import { Modal } from '../../components/ui';
import './styles/registration-confirmation.css';

export function RegistrationConfirmationDialog({
  plan,
  catalog,
  busy,
  error,
  hasConflicts,
  onClose,
  onConfirm,
}: {
  plan: SavedPlan;
  catalog: PlannerSection[];
  busy: boolean;
  error: string;
  hasConflicts: (codes: string[]) => boolean;
  onClose: () => void;
  onConfirm: (codes: string[]) => void;
}) {
  const options = confirmationOptions(catalog, plan).map((group) => {
    const conflict = group.valid && hasConflicts(group.codes);
    return conflict
      ? {
          ...group,
          valid: false,
          issues: [
            ...group.issues,
            'Các buổi học trong nhóm còn trùng giờ. Hãy chỉnh sửa phương án.',
          ],
        }
      : group;
  });
  const eligible = options.filter((g) => g.valid && !g.recorded);
  const [chosen, setChosen] = useState<string[]>([]);
  const master = useRef<HTMLInputElement>(null);
  const count = eligible.filter((g) => chosen.includes(g.id)).length;
  const allSelected = !!eligible.length && count === eligible.length;
  useEffect(() => {
    if (master.current)
      master.current.indeterminate = count > 0 && !allSelected;
  }, [count, allSelected]);
  const selected = [
    ...new Set([
      ...(plan.registeredCodes ?? []),
      ...eligible.filter((g) => chosen.includes(g.id)).flatMap((g) => g.codes),
    ]),
  ];
  const validation = selectionValidation(catalog, selected);
  const conflicts = hasConflicts(selected);
  const newCount = selected.filter(
    (code) => !plan.registeredCodes?.includes(code),
  ).length;
  return (
    <Modal
      open
      pending={busy}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title="Xác nhận lớp thực tế đã đăng ký"
      description="Chỉ ghi nhận các lớp bạn đã đăng ký trên hệ thống trường. MyUIT không xác minh hoặc thực hiện đăng ký học phần thay bạn."
      headerExtra={
        <div className="confirmation-selection-bar">
          <label className="confirmation-select-all">
            <input
              ref={master}
              type="checkbox"
              checked={allSelected}
              disabled={busy || !eligible.length}
              onChange={(e) =>
                setChosen(e.target.checked ? eligible.map((g) => g.id) : [])
              }
            />
            Chọn tất cả
          </label>
          <p role="status">
            Đã chọn {count}/{eligible.length} nhóm lớp · {newCount} lớp mới
          </p>
        </div>
      }
      footer={
        <>
          <button
            className="button secondary"
            disabled={busy}
            onClick={onClose}
          >
            Hủy
          </button>
          <button
            className="button primary"
            disabled={busy || !newCount || !validation.valid || conflicts}
            onClick={() => onConfirm(selected)}
          >
            <CircleCheck size={17} aria-hidden="true" />
            {busy ? 'Đang ghi nhận…' : 'Xác nhận lớp đã đăng ký'}
          </button>
        </>
      }
    >
      <div
        className="confirmation-group-list"
        aria-label="Các nhóm lớp trong phương án"
      >
        {options.map((group) => (
          <div
            className={`confirmation-group ${!group.valid ? 'invalid' : ''}`}
            key={group.id}
          >
            <label>
              <input
                type="checkbox"
                aria-label={`Chọn nhóm ${group.codes.join(', ')}`}
                disabled={busy || !group.valid || group.recorded}
                checked={group.recorded || chosen.includes(group.id)}
                onChange={(e) =>
                  setChosen((current) =>
                    e.target.checked
                      ? [...current, group.id]
                      : current.filter((id) => id !== group.id),
                  )
                }
              />
              <span>
                <strong>{group.name}</strong>
                {group.sections.map((section) => (
                  <span className="confirmation-group-code" key={section.code}>
                    {section.code} ·{' '}
                    {section.component === 'lecture'
                      ? 'LT'
                      : section.component === 'practice'
                        ? 'TH'
                        : section.format || 'Chưa rõ hình thức'}
                    {plan.registeredCodes?.includes(section.code)
                      ? ' · Đã ghi nhận'
                      : ''}
                  </span>
                ))}
                {group.recorded && (
                  <span className="field-help">
                    Đã ghi nhận · giữ nguyên xác nhận
                  </span>
                )}
                {!group.valid && (
                  <span className="confirmation-group-issues">
                    Không thể chọn nhóm này. {group.issues.join(' ')}
                  </span>
                )}
              </span>
            </label>
          </div>
        ))}
      </div>
      {options.some((g) => !g.valid) && (
        <p className="field-help">
          Nhóm chưa hợp lệ không nằm trong “Chọn tất cả”. Hủy để chỉnh sửa bản
          nháp; MyUIT không tự thêm lớp còn thiếu.
        </p>
      )}
      {conflicts && (
        <p role="alert" className="form-error">
          Các nhóm đang chọn còn trùng giờ. Hãy bỏ chọn nhóm xung đột trước khi
          xác nhận.
        </p>
      )}
      {!!newCount &&
        !validation.valid &&
        validation.issues.map((issue, i) => (
          <p className="form-error" key={i}>
            {issue.message}
          </p>
        ))}
      <p className="field-help">
        HT2 chưa có giờ cố định. Chọn nhóm chỉ đánh dấu trong hộp thoại; bấm xác
        nhận để cập nhật MyUIT.
      </p>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </Modal>
  );
}
