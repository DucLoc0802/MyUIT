'use client';
import { Modal, ValidatedForm } from '@/components/ui';
import { legacyAttemptId } from '@/domain/academic/legacy-records.ts';
import {
  validatePlan,
  type PlanAttempt,
} from '@/domain/academic/semester-plan.rules.ts';
import type { SemesterPlannerState } from '@/features/academic-planner/hooks/useSemesterPlanner';
import { termName } from '@/features/academic-planner/model/semester-planner.model';
import {
  withGrade,
  type GradeField,
} from '@/features/academic-planner/academic-grade-presentation';
type Props = Pick<
  SemesterPlannerState,
  | 'draft'
  | 'setDraft'
  | 'plan'
  | 'change'
  | 'setError'
  | 'legacyRecords'
  | 'pending'
  | 'draftGradeField'
  | 'setDraftGradeField'
  | 'error'
>;
export function AcademicAttemptEditor({
  draft,
  setDraft,
  plan,
  change,
  setError,
  legacyRecords,
  pending,
  draftGradeField,
  setDraftGradeField,
  error,
}: Props) {
  return (
    <>
      {draft && (
        <Modal
          open
          onOpenChange={(open) => {
            if (!open) setDraft(null);
          }}
          title="Thông tin lần học"
          description="Thông tin cá nhân không sửa danh mục chung hoặc xác nhận điều kiện tự chọn."
        >
          <ValidatedForm
            className="form-stack"
            onSubmit={(e) => {
              e.preventDefault();
              if (!plan) return;
              const exists = plan.attempts.some((a) => a.id === draft.id);
              const duplicateAttempts =
                !exists && draft.courseCode.trim()
                  ? plan.attempts.filter(
                      (a) =>
                        (a.catalogCode ?? a.courseCode).trim().toUpperCase() ===
                        (draft.catalogCode ?? draft.courseCode)
                          .trim()
                          .toUpperCase(),
                    )
                  : [];
              if (
                duplicateAttempts.length > 0 &&
                !window.confirm(
                  `${draft.courseCode} đã có ở ${duplicateAttempts.map((a) => termName(a.semester)).join(', ')}. Bạn muốn thêm một lần học lại hoặc cải thiện có chủ đích?`,
                )
              )
                return;
              try {
                const next = validatePlan({
                  ...plan,
                  attempts: [
                    ...plan.attempts.filter((a) => a.id !== draft.id),
                    {
                      ...draft,
                      attemptType:
                        duplicateAttempts.length &&
                        draft.attemptType === 'initial'
                          ? 'retake'
                          : draft.attemptType,
                    },
                  ],
                });
                change(next);
                setDraft(null);
                setError('');
              } catch (e) {
                setError(
                  e instanceof Error ? e.message : 'Dữ liệu không hợp lệ.',
                );
              }
            }}
          >
            {legacyRecords.some((r) => draft.id === legacyAttemptId(r.id)) && (
              <div className="info-callout">
                Điểm thô gốc:{' '}
                {legacyRecords.find((r) => draft.id === legacyAttemptId(r.id))
                  ?.grade ?? 'Chưa nhập'}
                . Bản gốc được giữ nguyên; điểm cuối môn dưới đây do bạn đối
                chiếu, không tự quy đổi.
              </div>
            )}
            {draft.kind === 'numeric' ? (
              <fieldset
                className="semester-grade-editor"
                disabled={draft.creditsUnknown || pending}
              >
                <legend>Điểm cuối môn</legend>
                <div className="form-row">
                  <label>
                    Loại điểm
                    <select
                      value={draftGradeField}
                      onChange={(e) =>
                        setDraftGradeField(e.target.value as GradeField)
                      }
                    >
                      <option value="actual">Thực tế</option>
                      <option value="expected">Dự kiến</option>
                    </select>
                  </label>
                  <label>
                    Điểm cuối môn (0–10)
                    <input
                      type="number"
                      min={0}
                      max={10}
                      step="0.1"
                      value={draft[draftGradeField] ?? ''}
                      onChange={(e) =>
                        setDraft(
                          withGrade(draft, draftGradeField, e.target.value),
                        )
                      }
                    />
                  </label>
                </div>
                <p className="field-help">
                  Để trống là chưa có điểm. Thực tế được ưu tiên; đổi loại để
                  chỉnh sửa không tự chuyển hoặc xóa điểm còn lại.
                </p>
                {draft.actual !== null && draft.expected !== null && (
                  <p className="field-help">
                    Dự kiến đã lưu: {draft.expected.toLocaleString('vi')}; kết
                    quả đang ưu tiên thực tế:{' '}
                    {draft.actual.toLocaleString('vi')}.
                  </p>
                )}
                {draftGradeField === 'actual' &&
                  draft.actual === null &&
                  draft.expected !== null && (
                    <button
                      type="button"
                      className="button secondary"
                      onClick={() =>
                        setDraft({ ...draft, actual: draft.expected })
                      }
                    >
                      Dùng điểm dự kiến làm thực tế
                    </button>
                  )}
              </fieldset>
            ) : (
              <label>
                Kết quả môn điều kiện
                <select
                  value={draft.result}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      result: e.target.value as PlanAttempt['result'],
                    })
                  }
                >
                  <option value="unknown">Chưa có kết quả</option>
                  <option value="passed">Qua môn</option>
                  <option value="failed">Không qua môn</option>
                </select>
              </label>
            )}
            <label>
              Mã môn (nếu có)
              <input
                maxLength={40}
                value={draft.courseCode}
                onChange={(e) =>
                  setDraft({ ...draft, courseCode: e.target.value })
                }
              />
            </label>
            <label>
              Tên môn
              <input
                required
                maxLength={200}
                value={draft.courseName}
                onChange={(e) =>
                  setDraft({ ...draft, courseName: e.target.value })
                }
              />
            </label>
            <label>
              Học kỳ
              <select
                value={draft.semester}
                onChange={(e) =>
                  setDraft({ ...draft, semester: Number(e.target.value) })
                }
              >
                {Array.from({ length: plan?.semesterCount ?? 8 }, (_, i) => (
                  <option key={i} value={i + 1}>
                    {termName(i + 1)}
                  </option>
                ))}
              </select>
            </label>
            {draft.kind === 'numeric' && (
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={draft.creditsUnknown ?? false}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      creditsUnknown: e.target.checked,
                      credits: 0,
                      lectureCredits: null,
                      practiceCredits: null,
                    })
                  }
                />
                Chưa rõ tín chỉ (giữ điểm đã nhập, chưa tính GPA)
              </label>
            )}
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={draft.lectureCredits !== null}
                disabled={draft.creditsUnknown}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    lectureCredits: e.target.checked ? draft.credits : null,
                    practiceCredits: e.target.checked ? 0 : null,
                  })
                }
              />
              Biết tín chỉ lý thuyết / thực hành
            </label>
            {draft.lectureCredits !== null && (
              <div className="form-row">
                {(['lectureCredits', 'practiceCredits'] as const).map(
                  (field) => (
                    <label key={field}>
                      {field === 'lectureCredits'
                        ? 'Tín chỉ lý thuyết'
                        : 'Tín chỉ thực hành'}
                      <input
                        required
                        type="number"
                        min={0}
                        max={100}
                        step="0.01"
                        value={draft[field] ?? ''}
                        onChange={(e) => {
                          const value = Number(e.target.value);
                          setDraft({
                            ...draft,
                            [field]: value,
                            credits:
                              Math.round(
                                (value +
                                  (draft[
                                    field === 'lectureCredits'
                                      ? 'practiceCredits'
                                      : 'lectureCredits'
                                  ] ?? 0)) *
                                  100,
                              ) / 100,
                          });
                        }}
                      />
                    </label>
                  ),
                )}
              </div>
            )}
            <label>
              Tổng tín chỉ
              <input
                required
                type="number"
                min={
                  draft.kind === 'conditional' || draft.creditsUnknown
                    ? 0
                    : 0.01
                }
                max={100}
                step="0.01"
                readOnly={draft.lectureCredits !== null || draft.creditsUnknown}
                value={draft.credits}
                onChange={(e) =>
                  setDraft({ ...draft, credits: Number(e.target.value) })
                }
              />
            </label>
            <label>
              Loại kết quả
              <select
                value={draft.kind}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    kind: e.target.value as PlanAttempt['kind'],
                    credits:
                      e.target.value === 'conditional' ? 0 : draft.credits,
                    creditsUnknown: false,
                    lectureCredits: null,
                    practiceCredits: null,
                    actual: null,
                    expected: null,
                    result: 'unknown',
                  })
                }
              >
                <option value="numeric">Điểm cuối môn (0–10)</option>
                <option value="conditional">
                  Môn điều kiện (GDTC / GDQP-AN, không tính GPA)
                </option>
              </select>
            </label>
            <label>
              Lần học
              <select
                value={draft.attemptType}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    attemptType: e.target.value as PlanAttempt['attemptType'],
                  })
                }
              >
                <option value="initial">Lần đầu</option>
                <option value="retake">Học lại</option>
                <option value="improvement">Học cải thiện</option>
              </select>
            </label>
            {error && (
              <p role="alert" className="form-error">
                {error}
              </p>
            )}
            {legacyRecords.some((r) => draft.id === legacyAttemptId(r.id)) &&
              !plan?.attempts.some((a) => a.id === draft.id) && (
                <label className="checkbox-label">
                  <input type="checkbox" required />
                  Tôi đã đối chiếu học kỳ, tín chỉ và thang điểm; bản ghi gốc
                  không tự tính thêm vào GPA.
                </label>
              )}
            <div className="form-actions">
              {plan?.attempts.some((a) => a.id === draft.id) && (
                <button
                  type="button"
                  className="button danger-text"
                  onClick={() => {
                    if (window.confirm('Xóa lần học này khỏi kế hoạch?')) {
                      change({
                        ...plan,
                        attempts: plan.attempts.filter(
                          (a) => a.id !== draft.id,
                        ),
                      });
                      setDraft(null);
                    }
                  }}
                >
                  Xóa lần học
                </button>
              )}
              <button className="button primary">Áp dụng vào kế hoạch</button>
            </div>
          </ValidatedForm>
        </Modal>
      )}
    </>
  );
}
