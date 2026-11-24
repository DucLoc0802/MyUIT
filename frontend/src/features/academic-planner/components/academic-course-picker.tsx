'use client';
import { Modal } from '@/components/ui';
import type { SemesterPlannerState } from '@/features/academic-planner/hooks/useSemesterPlanner';
import {
  newAttempt,
  termName,
} from '@/features/academic-planner/model/semester-planner.model';
type Props = Pick<
  SemesterPlannerState,
  | 'picker'
  | 'repeatOpen'
  | 'setPicker'
  | 'query'
  | 'setQuery'
  | 'catalogError'
  | 'setCatalogRetry'
  | 'catalog'
  | 'error'
  | 'matching'
  | 'selected'
  | 'setSelected'
  | 'creditChoices'
  | 'setCreditChoices'
  | 'editAttempt'
  | 'validSelection'
  | 'pending'
  | 'applySelected'
  | 'setRepeatOpen'
  | 'repeats'
  | 'plan'
  | 'repeatType'
  | 'setRepeatType'
>;
export function AcademicCoursePicker({
  picker,
  repeatOpen,
  setPicker,
  query,
  setQuery,
  catalogError,
  setCatalogRetry,
  catalog,
  error,
  matching,
  selected,
  setSelected,
  creditChoices,
  setCreditChoices,
  editAttempt,
  validSelection,
  pending,
  applySelected,
  setRepeatOpen,
  repeats,
  plan,
  repeatType,
  setRepeatType,
}: Props) {
  return (
    <>
      <Modal
        open={picker !== null && !repeatOpen}
        onOpenChange={(open) => {
          if (!open) setPicker(null);
        }}
        title={`Thêm môn học · ${picker ? termName(picker) : ''}`}
        description="Tìm trong toàn bộ danh mục môn học UIT hoặc nhập thủ công. Việc thêm môn không đăng ký lớp hoặc tạo điểm thực tế."
      >
        <div className="form-stack">
          <label>
            Tìm môn theo mã hoặc tên
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <h3>Danh mục môn học UIT</h3>
          {catalogError && (
            <div className="form-error" role="alert">
              {catalogError}
              <button
                className="text-link"
                onClick={() => setCatalogRetry((n) => n + 1)}
              >
                Thử tải lại danh mục
              </button>
            </div>
          )}
          {!catalog && !catalogError && (
            <p role="status">Đang tải toàn bộ danh mục…</p>
          )}
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <div className="course-picker-list">
            {matching.map((c) => (
              <div className="academic-picker-course" key={c.code}>
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={selected.includes(c.code)}
                    onChange={(e) =>
                      setSelected((old) =>
                        e.target.checked
                          ? [...old, c.code]
                          : old.filter((x) => x !== c.code),
                      )
                    }
                  />
                  <span>
                    <strong>
                      {c.code} · {c.name}
                    </strong>
                    <small>
                      {c.special
                        ? 'Môn điều kiện · không tính GPA'
                        : c.creditValues.length === 1
                          ? c.creditValues[0] + ' TC'
                          : c.creditValues.length > 1
                            ? 'Tín chỉ khác nhau theo nguồn: ' +
                              c.creditValues.join(' / ') +
                              ' TC · cần đối chiếu'
                            : 'Chưa rõ tín chỉ'}
                    </small>
                    {c.nameConflict && (
                      <small>
                        Tên môn khác nhau giữa các nguồn; đang dùng tên danh mục
                        hiện có.
                      </small>
                    )}
                  </span>
                </label>
                {selected.includes(c.code) &&
                  !c.special &&
                  c.creditValues.length !== 1 && (
                    <label className="field-help">
                      Tín chỉ đã đối chiếu cho {c.code}
                      <input
                        type="number"
                        aria-label={'Tín chỉ đã đối chiếu ' + c.code}
                        min="0.01"
                        max="100"
                        step="0.01"
                        value={creditChoices[c.code] ?? ''}
                        onChange={(e) =>
                          setCreditChoices((old) => ({
                            ...old,
                            [c.code]: Number(e.target.value),
                          }))
                        }
                      />
                    </label>
                  )}
              </div>
            ))}
          </div>
          {catalog && !matching.length ? (
            <p>Không tìm thấy môn phù hợp.</p>
          ) : null}
          <div className="form-actions">
            <button
              className="button secondary"
              onClick={() => {
                editAttempt(newAttempt(picker!));
                setPicker(null);
              }}
            >
              Nhập môn thủ công
            </button>
            <button
              className="button primary"
              disabled={!validSelection || pending}
              onClick={() => applySelected()}
            >
              Thêm {selected.length} môn đã chọn
            </button>
          </div>
        </div>
      </Modal>
      <Modal
        open={repeatOpen}
        onOpenChange={setRepeatOpen}
        title="Thêm lần học khác"
        description="Môn đã có trong kế hoạch. Chỉ tiếp tục nếu đây là lần học lại hoặc học cải thiện có chủ đích; mỗi lần học có mã bản ghi riêng."
      >
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <ul>
          {repeats.map((c) => (
            <li key={c.code}>
              {c.code}:{' '}
              {plan?.attempts
                .filter(
                  (a) =>
                    (a.catalogCode ?? a.courseCode).trim().toUpperCase() ===
                    c.code,
                )
                .map((a) => termName(a.semester))
                .join(', ')}
            </li>
          ))}
        </ul>
        <label>
          Loại lần học
          <select
            value={repeatType}
            onChange={(e) =>
              setRepeatType(e.target.value as 'retake' | 'improvement')
            }
          >
            <option value="retake">Học lại</option>
            <option value="improvement">Học cải thiện</option>
          </select>
        </label>
        <div className="form-actions">
          <button
            className="button secondary"
            onClick={() => setRepeatOpen(false)}
          >
            Hủy thêm lần học
          </button>
          <button
            className="button primary"
            onClick={() => applySelected(true)}
          >
            Thêm lần học có chủ đích
          </button>
        </div>
      </Modal>
    </>
  );
}
