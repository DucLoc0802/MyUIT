'use client';
import { type PlanAttempt } from '@/domain/academic/semester-plan.rules.ts';
import { SemesterAverage } from '@/features/academic-planner/components/semester-planner.presentation';
import type { SemesterPlannerState } from '@/features/academic-planner/hooks/useSemesterPlanner';
import {
  shown,
  termName,
} from '@/features/academic-planner/model/semester-planner.model';
import {
  gradeField,
  toggleGrade,
  withGrade,
} from '@/features/academic-planner/academic-grade-presentation';
type Props = Pick<
  SemesterPlannerState,
  | 'plan'
  | 'setPicker'
  | 'setQuery'
  | 'setSelected'
  | 'update'
  | 'pending'
  | 'currentSemester'
  | 'editAttempt'
  | 'calculation'
  | 'change'
>;
export function AcademicPlanContent({
  plan,
  setPicker,
  setQuery,
  setSelected,
  update,
  pending,
  currentSemester,
  editAttempt,
  calculation,
  change,
}: Props) {
  return (
    <>
      {!plan ? (
        <p role="status">Đang tải kế hoạch…</p>
      ) : (
        <>
          <div className="semester-layout">
            <div>
              <div className="semester-grid">
                {Array.from(
                  { length: plan.semesterCount },
                  (_, i) => i + 1,
                ).map((term) => (
                  <section
                    className="panel semester-card"
                    key={term}
                    data-semester={term % 2 ? 'first' : 'second'}
                    aria-label={termName(term)}
                  >
                    <div className="panel-heading">
                      <h3>{termName(term)}</h3>
                      <button
                        className="button secondary"
                        onClick={() => {
                          setPicker(term);
                          setQuery('');
                          setSelected([]);
                        }}
                      >
                        Thêm môn học
                      </button>
                    </div>
                    <div
                      className="table-scroll"
                      tabIndex={0}
                      role="region"
                      aria-label={`Bảng ${termName(term)}`}
                    >
                      <table>
                        <thead>
                          <tr>
                            <th>Môn học</th>
                            <th>TC</th>
                            <th>Điểm</th>
                            <th>Sửa</th>
                          </tr>
                        </thead>
                        <tbody>
                          {plan.attempts
                            .filter((a) => a.semester === term)
                            .map((a) => (
                              <tr key={a.id}>
                                <td>
                                  <strong className="academic-course-code">
                                    {a.courseCode || 'Môn tự nhập'}
                                  </strong>
                                  <span className="academic-course-name">
                                    {a.courseName}
                                  </span>
                                  <small>
                                    {a.catalogCode
                                      ? 'Có mã danh mục gốc'
                                      : 'Tự nhập · chưa xác minh điều kiện'}{' '}
                                    ·{' '}
                                    {a.attemptType === 'retake'
                                      ? 'Học lại'
                                      : a.attemptType === 'improvement'
                                        ? 'Cải thiện'
                                        : 'Lần đầu'}
                                  </small>
                                </td>
                                <td>
                                  {a.teachingOrigin?.special
                                    ? 'Tính riêng'
                                    : a.credits || 'Chưa rõ'}
                                </td>
                                {a.kind === 'conditional' ? (
                                  <td>
                                    <select
                                      aria-label={`Kết quả ${a.courseCode || a.courseName}`}
                                      value={a.result}
                                      onChange={(e) =>
                                        update({
                                          ...a,
                                          result: e.target
                                            .value as PlanAttempt['result'],
                                        })
                                      }
                                    >
                                      <option value="unknown">
                                        Chưa có kết quả
                                      </option>
                                      <option value="passed">Qua môn</option>
                                      <option value="failed">
                                        Không qua môn
                                      </option>
                                    </select>
                                  </td>
                                ) : (
                                  <td className="semester-grade-cell">
                                    <input
                                      className="grade-input"
                                      disabled={pending || a.creditsUnknown}
                                      aria-label={
                                        'Điểm ' +
                                        (gradeField(a, currentSemester) ===
                                        'actual'
                                          ? 'thực tế'
                                          : 'dự kiến') +
                                        ' ' +
                                        (a.courseCode || a.courseName)
                                      }
                                      type="number"
                                      min={0}
                                      max={10}
                                      step="0.1"
                                      value={
                                        a[gradeField(a, currentSemester)] ?? ''
                                      }
                                      onChange={(e) =>
                                        update(
                                          withGrade(
                                            a,
                                            gradeField(a, currentSemester),
                                            e.target.value,
                                          ),
                                        )
                                      }
                                    />
                                    <button
                                      type="button"
                                      className="semester-grade-type"
                                      disabled={pending}
                                      data-mode={gradeField(a, currentSemester)}
                                      aria-pressed={
                                        gradeField(a, currentSemester) ===
                                        'actual'
                                      }
                                      aria-label={`Điểm ${gradeField(a, currentSemester) === 'actual' ? 'thực tế' : 'dự kiến'} ${a.courseCode || a.courseName} — nhấn để chuyển sang điểm ${gradeField(a, currentSemester) === 'actual' ? 'dự kiến' : 'thực tế'}`}
                                      aria-describedby={
                                        a.actual !== null && a.expected !== null
                                          ? `grade-policy-${a.id}`
                                          : undefined
                                      }
                                      onClick={() =>
                                        update(toggleGrade(a, currentSemester))
                                      }
                                    >
                                      <span aria-hidden="true">
                                        {gradeField(a, currentSemester) ===
                                        'actual'
                                          ? '✓'
                                          : '◷'}
                                      </span>{' '}
                                      {gradeField(a, currentSemester) ===
                                      'actual'
                                        ? 'Thực tế'
                                        : 'Dự kiến'}
                                    </button>
                                    {a.actual !== null &&
                                      a.expected !== null && (
                                        <small
                                          id={`grade-policy-${a.id}`}
                                          title={`Giữ cả hai điểm: thực tế ${a.actual}, dự kiến ${a.expected}. Nút đổi ô điểm đang xem; GPA vẫn ưu tiên điểm thực tế.`}
                                        >
                                          GPA ưu tiên thực tế
                                        </small>
                                      )}
                                  </td>
                                )}
                                <td>
                                  <button
                                    className="text-link"
                                    aria-label={`Sửa lần học ${a.courseCode || a.courseName}`}
                                    onClick={() => editAttempt(a)}
                                  >
                                    Sửa
                                  </button>
                                </td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                    {!plan.attempts.some((a) => a.semester === term) && (
                      <p className="semester-empty">
                        Chưa có môn học trong kỳ này.
                      </p>
                    )}
                    <SemesterAverage
                      term={term}
                      plan={plan}
                      calculation={calculation}
                    />
                  </section>
                ))}
              </div>
              <button
                className="button secondary"
                disabled={plan.semesterCount >= 40}
                onClick={() =>
                  change({ ...plan, semesterCount: plan.semesterCount + 2 })
                }
              >
                Thêm năm học
              </button>
            </div>
            <aside className="panel gpa-summary">
              <h3>Điểm trung bình</h3>
              <dl>
                <div className="gpa-current">
                  <dt>ĐTBCTL hiện tại</dt>
                  <dd>
                    {shown(calculation?.actual.cumulativeAverage ?? null)}
                  </dd>
                </div>
                <div className="gpa-secondary">
                  <dt>ĐTBC thực tế</dt>
                  <dd>{shown(calculation?.actual.generalAverage ?? null)}</dd>
                </div>
                <div className="gpa-secondary">
                  <dt>Tín chỉ tích lũy tính điểm</dt>
                  <dd>{calculation?.actual.earnedCredits ?? 'Chưa có'}</dd>
                </div>
                <div className="gpa-projected">
                  <dt>ĐTBCTL dự kiến cuối kế hoạch</dt>
                  <dd>
                    {shown(calculation?.projected.cumulativeAverage ?? null)}
                  </dd>
                  <small>Bao gồm điểm thực tế và giả định dự kiến</small>
                </div>
              </dl>
              <label className="gpa-target">
                ĐTBCTL mục tiêu
                <input
                  type="number"
                  min={0}
                  max={10}
                  step="0.01"
                  value={plan.target ?? ''}
                  onChange={(e) =>
                    change({
                      ...plan,
                      target:
                        e.target.value === '' ? null : Number(e.target.value),
                    })
                  }
                />
              </label>
              <p>
                {!calculation || calculation.targetReached === null
                  ? 'Chưa đủ giả định để đánh giá mục tiêu.'
                  : calculation?.targetReached
                    ? 'Kịch bản dự kiến đạt mục tiêu.'
                    : 'Kịch bản dự kiến chưa đạt mục tiêu.'}
              </p>
              {calculation?.requiredAverage !== null &&
              calculation?.requiredAverage !== undefined ? (
                <p>
                  Điểm TB cần cho các tín chỉ còn lại:{' '}
                  {shown(calculation.requiredAverage)}
                  {calculation.requiredAverage > 10
                    ? ' · Vượt thang điểm 10.'
                    : '. Giả định mọi môn còn lại đạt từ 5,0.'}
                </p>
              ) : (
                <p className="field-help">
                  Điểm cần đạt chỉ tính khi các môn còn lại có danh tính và tín
                  chỉ không mâu thuẫn, không có lần học lặp.
                </p>
              )}
              {calculation?.incomplete && (
                <p className="form-error">
                  Còn môn chưa đủ tín chỉ hoặc điểm dự kiến. Kết quả hiện chỉ là
                  một phần kế hoạch.
                </p>
              )}
              {calculation?.projected.conflict && (
                <p className="form-error">
                  Cùng một môn có tín chỉ hoặc loại điểm khác nhau. Kiểm tra các
                  lần học trước khi tính tích lũy.
                </p>
              )}
              <h4>ĐTBCTL sau mỗi kỳ</h4>
              <p className="field-help">
                Các kỳ có môn trong kế hoạch; cột thực tế chỉ hiện khi kỳ đó đã
                có điểm thực tế.
              </p>
              <div
                className="gpa-progression-scroll"
                role="region"
                aria-label="Tiến trình điểm tích lũy"
                tabIndex={0}
              >
                <table className="gpa-progression">
                  <thead>
                    <tr>
                      <th>Học kỳ</th>
                      <th>Thực tế</th>
                      <th>Dự kiến</th>
                    </tr>
                  </thead>
                  <tbody>
                    {calculation?.terms
                      .filter((t) =>
                        plan.attempts.some((a) => a.semester === t.semester),
                      )
                      .map((t) => {
                        const hasActual = plan.attempts.some(
                          (a) =>
                            a.semester === t.semester &&
                            a.kind === 'numeric' &&
                            a.actual !== null,
                        );
                        const hasExpected = plan.attempts.some(
                          (a) =>
                            a.semester <= t.semester &&
                            a.kind === 'numeric' &&
                            a.actual === null &&
                            a.expected !== null,
                        );
                        return (
                          <tr key={t.semester}>
                            <th scope="row">
                              Kỳ {t.semester % 2 ? 1 : 2} · N
                              {Math.ceil(t.semester / 2)}
                            </th>
                            <td>
                              {!hasActual || t.cumulative === null ? (
                                <span className="muted">Chưa có</span>
                              ) : (
                                shown(t.cumulative)
                              )}
                            </td>
                            <td>
                              {hasExpected ? (
                                shown(t.projectedCumulative)
                              ) : (
                                <span className="muted">Chưa có</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
                {!plan.attempts.length && (
                  <p className="field-help">
                    Thêm môn và nhập điểm để xem tiến trình.
                  </p>
                )}
              </div>
              <p className="field-help">
                Môn điều kiện không góp GPA. Điểm thực tế thay dự kiến; môn lặp
                lấy điểm cao nhất, tín chỉ một lần. Không xác nhận tốt nghiệp.
              </p>
            </aside>
          </div>
        </>
      )}
    </>
  );
}
