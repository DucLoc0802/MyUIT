'use client';
import { useEffect, useState } from 'react';
import { teachingPlans } from '@/lib/teaching-plans';
import { previewTeaching } from '../../domain/academic/teaching-plan.rules.ts';
import type { SemesterPlan } from '../../domain/academic/semester-plan.rules.ts';
import type { CurriculumDetail } from '../../domain/curricula/curriculum.presentation.ts';
import { api } from '@/lib/api';
import { Modal } from '../../components/ui';

export function TeachingPlanSelector({
  plan,
  disabled,
  hasLegacy,
  onApply,
  previousSelection,
}: {
  plan: SemesterPlan;
  disabled: boolean;
  hasLegacy: boolean;
  previousSelection?: { programId: string; specializationId: string } | null;
  onApply: (
    programId: string,
    specializationId: string,
    confirmMerge: boolean,
  ) => Promise<boolean>;
}) {
  const [proposed, setProposed] = useState<{
    programId: string;
    specializationId: string;
  } | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false),
    [requirementsOpen, setRequirementsOpen] = useState(false);
  const [requirements, setRequirements] = useState<CurriculumDetail | null>(
      null,
    ),
    [error, setError] = useState('');
  const programId =
    proposed?.programId ??
    plan.teaching?.programId ??
    previousSelection?.programId ??
    '';
  const specializationId =
    proposed?.specializationId ??
    plan.teaching?.specializationId ??
    previousSelection?.specializationId ??
    '';
  const program = teachingPlans.programs.find((p) => p.id === programId);
  const branchRequired = program?.semesters.some((s) => s.specializationId);
  const preview =
    program &&
    (branchRequired
      ? ['is-management', 'is-healthcare'].includes(specializationId)
      : specializationId === '')
      ? previewTeaching(teachingPlans, plan, programId, specializationId)
      : null;
  useEffect(() => {
    let active = true;
    if (!requirementsOpen || !programId) return;
    // Existing requirements are retained as a separate reference source. No course enrichment.
    api<CurriculumDetail>(
      `/curricula/${programId}?specializationId=${specializationId}`,
    )
      .then((value) => {
        if (active) setRequirements(value);
      })
      .catch((e: Error) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [requirementsOpen, programId, specializationId]);
  async function select(next: { programId: string; specializationId: string }) {
    if (
      next.programId === plan.teaching?.programId &&
      next.specializationId === plan.teaching.specializationId
    ) {
      setProposed(null);
      return;
    }
    setProposed(next);
    if (next.programId === 'he-thong-thong-tin' && !next.specializationId)
      return;
    if (plan.attempts.length || hasLegacy || plan.target !== null) {
      setPreviewOpen(true);
      return;
    }
    await onApply(next.programId, next.specializationId, false);
    setProposed(null);
  }
  const cancel = () => {
    setPreviewOpen(false);
    setProposed(null);
  };
  return (
    <section
      className="panel form-stack teaching-plan-selector"
      aria-label="Kế hoạch giảng dạy tham khảo"
    >
      <fieldset className="form-row" disabled={disabled}>
        <label>
          Ngành học
          <select
            value={programId}
            onChange={(e) =>
              void select({ programId: e.target.value, specializationId: '' })
            }
          >
            <option value="" disabled>
              Chọn ngành học
            </option>
            {teachingPlans.programs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        {branchRequired && (
          <label>
            Chuyên ngành
            <select
              value={specializationId}
              onChange={(e) =>
                void select({ programId, specializationId: e.target.value })
              }
            >
              <option value="" disabled>
                Chọn chuyên ngành
              </option>
              <option value="is-management">Hệ thống thông tin quản lý</option>
              <option value="is-healthcare">Hệ thống thông tin y tế</option>
            </select>
          </label>
        )}
      </fieldset>
      {!plan.teaching && previousSelection && !proposed && (
        <div>
          <p className="field-help">
            Đã khôi phục lựa chọn ngành trước đây. Kế hoạch và điểm đã lưu chưa
            thay đổi.
          </p>
          <button
            className="button secondary"
            disabled={disabled || (branchRequired && !specializationId)}
            onClick={() => void select({ programId, specializationId })}
          >
            Xem gợi ý cho ngành đã lưu
          </button>
        </div>
      )}
      <p className="field-help">
        Chưa xác định khóa tuyển sinh áp dụng. Đây là kế hoạch giảng dạy tham
        khảo, chưa được UIT xác minh.
      </p>
      {disabled && (
        <p className="field-help">
          Lưu các thay đổi trong kế hoạch trước khi đổi ngành; vui lòng đợi thao
          tác lưu hoàn tất.
        </p>
      )}
      {program && (
        <button
          className="text-link"
          onClick={() => {
            setRequirements(null);
            setError('');
            setRequirementsOpen(true);
          }}
        >
          Xem yêu cầu chương trình
        </button>
      )}
      <Modal
        open={previewOpen}
        onOpenChange={(open) => {
          if (!open && !disabled) cancel();
        }}
        title="Xem trước thay đổi ngành học"
        description="Giữ nguyên các môn, học kỳ, điểm và mục tiêu đã lưu. Chỉ thêm gợi ý chưa có; các môn ngành cũ vẫn được giữ và chưa xác nhận khả năng công nhận."
      >
        {preview && (
          <>
            <p>
              {preview.program.name} · Giữ {preview.preserved} lần học · Thêm{' '}
              {preview.entries.length} gợi ý.
            </p>
            <details>
              <summary>Xem các môn sẽ thêm</summary>
              <ul>
                {preview.entries.map(({ entry, semester }) => (
                  <li key={entry.id}>
                    Kỳ {semester.number}: {entry.code} · {entry.label}
                  </li>
                ))}
              </ul>
            </details>
            <div className="form-actions">
              <button
                disabled={disabled}
                className="button secondary"
                onClick={cancel}
              >
                Hủy đổi ngành
              </button>
              <button
                disabled={disabled}
                className="button primary"
                onClick={async () => {
                  if (await onApply(programId, specializationId, true))
                    cancel();
                }}
              >
                Giữ dữ liệu, thêm gợi ý còn thiếu
              </button>
            </div>
          </>
        )}
      </Modal>
      <Modal
        open={requirementsOpen}
        onOpenChange={setRequirementsOpen}
        title="Yêu cầu chương trình tham khảo"
        description="Yêu cầu từ bộ dữ liệu chương trình hiện có được giữ riêng với kế hoạch giảng dạy mới; chưa xác nhận điều kiện tốt nghiệp hoặc khóa áp dụng."
      >
        <p>Nguồn kế hoạch: {program?.sourceId}</p>
        {program?.notes.map((note, i) => (
          <p key={i}>{note}</p>
        ))}
        {error && <p role="alert">{error}</p>}
        {requirements ? (
          <>
            <p>
              Tổng tín chỉ theo chương trình tham khảo cũ:{' '}
              {requirements.declaredCredits ?? 'Chưa rõ'}; chưa xác nhận khớp
              phiên bản kế hoạch mới.
            </p>
            <ul>
              {requirements.requirements.map((r) => (
                <li key={r.id}>
                  {String(r.description ?? r.type)}
                  {r.minimumCredits !== null ? ` · ${r.minimumCredits} TC` : ''}
                </li>
              ))}
            </ul>
            <details>
              <summary>
                Khối kiến thức và chuyên ngành từ nguồn tham khảo cũ
              </summary>
              <ul>
                {requirements.groups.map((g) => (
                  <li key={g.id}>
                    {g.name}: {g.credits ?? 'Chưa rõ'} TC
                  </li>
                ))}
              </ul>
              <ul>
                {requirements.specializations.map((s) => (
                  <li key={s.id}>{s.name}</li>
                ))}
              </ul>
            </details>
          </>
        ) : (
          !error && <p role="status">Đang tải yêu cầu…</p>
        )}
        <ul>
          {teachingPlans.issues
            .filter((i) => i.programId === programId)
            .map((i) => (
              <li key={i.id}>
                {i.id}: {i.description}
              </li>
            ))}
        </ul>
      </Modal>
    </section>
  );
}
