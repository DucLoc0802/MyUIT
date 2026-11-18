'use client';
import { useEffect, useMemo, useState } from 'react';
import { useUpdateBlocker } from './use-update-blocker';
import { api } from '@/lib/api';
import {
  searchAcademicCatalog,
  catalogAttempt,
  type AcademicCatalogCourse,
} from '../domain/academic/manual-catalog.rules.ts';
import {
  calculatePlan,
  validatePlan,
  type PlanAttempt,
  type SemesterPlan,
  type Preferences,
} from '../domain/academic/semester-plan.rules.ts';
import { Modal, ValidatedForm } from './ui';
import { useApp } from './app-provider';
import {
  gradeField,
  toggleGrade,
  withGrade,
  type GradeField,
} from '@/lib/academic-grade-presentation';
import {
  LegacyResultReview,
  legacyAttemptId,
  type LegacyAcademicRecord,
} from './legacy-result-review';
import './semester-planner.css';
export interface WorkspaceResponse {
  revision: number;
  plan: SemesterPlan;
  preferences: Preferences;
  calculation: ReturnType<typeof calculatePlan>;
}
const shown = (value: number | null) =>
  value === null ? 'Chưa có' : value.toFixed(2);
const termName = (term: number) =>
  `Kỳ ${term % 2 ? 1 : 2} – Năm ${Math.ceil(term / 2)}`;
const newAttempt = (semester: number): PlanAttempt => ({
  id: crypto.randomUUID(),
  semester,
  courseCode: '',
  courseName: '',
  credits: 0,
  lectureCredits: null,
  practiceCredits: null,
  actual: null,
  expected: null,
  kind: 'numeric',
  result: 'unknown',
  attemptType: 'initial',
  catalogCode: null,
  programId: null,
});
function SemesterAverage({
  term,
  plan,
  calculation,
}: {
  term: number;
  plan: SemesterPlan;
  calculation: ReturnType<typeof calculatePlan> | null;
}) {
  const rows = plan.attempts.filter((a) => a.semester === term);
  if (!rows.length) return null;
  const values = calculation?.terms[term - 1];
  const actual = values?.actual ?? null;
  const projected = values?.projected ?? null;
  const hasExpected = rows.some(
    (a) => a.kind === 'numeric' && a.actual === null && a.expected !== null,
  );
  return (
    <p className="semester-average">
      {actual !== null ? (
        <>
          <strong>ĐTBHK: {shown(actual)}</strong>
          {hasExpected && projected !== actual
            ? ' · Dự kiến: ' + shown(projected)
            : ''}
        </>
      ) : hasExpected && projected !== null ? (
        <strong>ĐTBHK dự kiến: {shown(projected)}</strong>
      ) : (
        'Chưa có điểm tính ĐTBHK.'
      )}
    </p>
  );
}
export function SemesterPlanner({
  legacyRecords,
}: {
  legacyRecords: LegacyAcademicRecord[];
}) {
  const currentSemester = null;
  const { notify } = useApp();
  const [data, setData] = useState<WorkspaceResponse | null>(null),
    [plan, setPlan] = useState<SemesterPlan | null>(null);
  const [error, setError] = useState(''),
    [pending, setPending] = useState(false),
    [dirty, setDirty] = useState(false);
  useUpdateBlocker(dirty || pending);
  const [retry, setRetry] = useState(0);
  const [picker, setPicker] = useState<number | null>(null),
    [query, setQuery] = useState(''),
    [selected, setSelected] = useState<string[]>([]);
  const [catalog, setCatalog] = useState<AcademicCatalogCourse[] | null>(null);
  const [catalogError, setCatalogError] = useState('');
  const [catalogRetry, setCatalogRetry] = useState(0);
  const [creditChoices, setCreditChoices] = useState<Record<string, number>>(
    {},
  );
  const [repeatOpen, setRepeatOpen] = useState(false);
  const [repeatType, setRepeatType] = useState<'retake' | 'improvement'>(
    'retake',
  );
  const [draft, setDraft] = useState<PlanAttempt | null>(null);
  const [draftGradeField, setDraftGradeField] =
    useState<GradeField>('expected');
  const [legacyOpen, setLegacyOpen] = useState(false);
  function editAttempt(attempt: PlanAttempt) {
    setDraft({ ...attempt });
    setDraftGradeField(gradeField(attempt, currentSemester));
  }
  useEffect(() => {
    let active = true;
    api<WorkspaceResponse>('/users/me/workspace')
      .then((value) => {
        if (active) {
          setData(value);
          setPlan(value.plan);
          setError('');
          setDirty(false);
        }
      })
      .catch((e: Error) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [retry]);
  const pickerOpen = picker !== null;
  useEffect(() => {
    let active = true;
    if (!pickerOpen || catalog) return;
    api<AcademicCatalogCourse[]>('/academic/course-catalog')
      .then((courses) => {
        if (active) {
          setCatalog(courses);
          setCatalogError('');
        }
      })
      .catch((issue: Error) => {
        if (active) setCatalogError(issue.message);
      });
    return () => {
      active = false;
    };
  }, [pickerOpen, catalog, catalogRetry]);
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);
  function change(next: SemesterPlan) {
    if (pending) return;
    setPlan(next);
    setDirty(true);
  }
  function update(a: PlanAttempt) {
    if (plan)
      change({
        ...plan,
        attempts: plan.attempts.map((old) => (old.id === a.id ? a : old)),
      });
  }
  let calculation: ReturnType<typeof calculatePlan> | null = null,
    validation = '';
  if (plan)
    try {
      calculation = calculatePlan(validatePlan(plan));
    } catch (e) {
      validation = e instanceof Error ? e.message : 'Kiểm tra dữ liệu.';
    }
  async function save() {
    if (!plan || !data || pending) return;
    setPending(true);
    setError('');
    try {
      const value = await api<WorkspaceResponse>(
        '/users/me/workspace/plan',
        'PUT',
        { revision: data.revision, plan: validatePlan(plan) },
      );
      setData(value);
      setPlan(value.plan);
      setDirty(false);
      notify('Đã lưu kế hoạch học kỳ.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không thể lưu.');
    } finally {
      setPending(false);
    }
  }
  const matching = useMemo(
    () => searchAcademicCatalog(catalog ?? [], query),
    [catalog, query],
  );
  const selectedCourses = (catalog ?? []).filter((c) =>
    selected.includes(c.code),
  );
  const validSelection =
    selectedCourses.length > 0 &&
    selectedCourses.every((c) => {
      const credits =
        creditChoices[c.code] ??
        (c.creditValues.length === 1 ? c.creditValues[0] : 0);
      return (
        c.special ||
        (credits !== undefined &&
          Number.isFinite(credits) &&
          credits > 0 &&
          credits <= 100 &&
          Math.abs(credits * 100 - Math.round(credits * 100)) < 1e-8)
      );
    });
  const repeats = selectedCourses.filter((c) =>
    plan?.attempts.some(
      (a) => (a.catalogCode ?? a.courseCode).trim().toUpperCase() === c.code,
    ),
  );
  function applySelected(intentionalRepeat = false) {
    if (!plan || picker === null || pending || !validSelection) return;
    try {
      const additions = selectedCourses.map((c) => {
        const attempt = catalogAttempt(c, picker, creditChoices[c.code]);
        return repeats.some((r) => r.code === c.code)
          ? { ...attempt, attemptType: repeatType }
          : attempt;
      });
      if (repeats.length && !intentionalRepeat) {
        setRepeatOpen(true);
        return;
      }
      change(
        validatePlan({ ...plan, attempts: [...plan.attempts, ...additions] }),
      );
      setPicker(null);
      setSelected([]);
      setRepeatOpen(false);
      setError('');
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : 'Không thể thêm môn.');
    }
  }
  return (
    <section className="semester-planner" aria-label="Kế hoạch học kỳ">
      <div className="panel-heading">
        <h2>Kế hoạch học kỳ</h2>
        <button
          className="button primary"
          disabled={!dirty || pending || !!validation}
          onClick={save}
        >
          {pending ? 'Đang lưu…' : 'Lưu kế hoạch'}
        </button>
      </div>
      {dirty && (
        <p className="field-help" role="status">
          Có thay đổi chưa lưu. Bấm Lưu kế hoạch trước khi chuyển trang.
        </p>
      )}
      {legacyRecords.length > 0 && (
        <div className="semester-legacy-notice">
          <p>
            {legacyRecords.length} bản ghi điểm cũ được giữ nguyên;{' '}
            {plan?.attempts.filter((a) =>
              legacyRecords.some((r) => a.id === legacyAttemptId(r.id)),
            ).length ?? 0}{' '}
            bản ghi đã có lần học đối chiếu trong kế hoạch đang xem.
          </p>
          <button className="text-link" onClick={() => setLegacyOpen(true)}>
            Đối chiếu điểm cũ vào học kỳ
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      {validation && (
        <p role="alert" className="form-error">
          {validation}
        </p>
      )}
      {error && (
        <button
          className="button secondary"
          disabled={pending}
          onClick={() => {
            if (
              !dirty ||
              window.confirm('Tải lại sẽ bỏ thay đổi chưa lưu. Tiếp tục?')
            )
              setRetry((n) => n + 1);
          }}
        >
          Tải lại kế hoạch
        </button>
      )}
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
      {legacyOpen && (
        <LegacyResultReview
          records={legacyRecords}
          attemptIds={plan?.attempts.map((a) => a.id) ?? []}
          onClose={() => setLegacyOpen(false)}
          onSelect={(record) => {
            const existing = plan?.attempts.find(
              (a) => a.id === legacyAttemptId(record.id),
            );
            editAttempt(
              existing ?? {
                ...newAttempt(currentSemester ?? 1),
                id: legacyAttemptId(record.id),
                courseCode: record.courseCode,
                courseName: record.courseName,
                credits: Number(record.credits),
              },
            );
            setLegacyOpen(false);
          }}
        />
      )}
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
    </section>
  );
}
