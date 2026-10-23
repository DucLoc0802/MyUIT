'use client';
import { useEffect, useMemo, useState } from 'react';
import { api } from '@/lib/api';
import { type CatalogCourse, requirementLabel } from '@/lib/course-catalog';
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
  withGrade,
  type GradeField,
} from '@/lib/academic-grade-presentation';
import {
  LegacyResultReview,
  legacyAttemptId,
  type LegacyAcademicRecord,
} from './legacy-result-review';
import './semester-planner.css';
import { TeachingPlanSelector } from './teaching-plan-selector';
import { teachingPlans } from '@/lib/teaching-plans';
import {
  resolveTeaching,
  teachingAttempt,
} from '../domain/academic/teaching-plan.rules.ts';
import { TeachingSemester } from './teaching-semester';
export interface WorkspaceResponse {
  previousTeachingSelection?: {
    programId: string;
    specializationId: string;
  } | null;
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
  credits: 3,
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
  profileVersion,
  currentSemester,
  legacyRecords,
}: {
  profileVersion: number;
  currentSemester: number | null;
  legacyRecords: LegacyAcademicRecord[];
}) {
  const { notify } = useApp();
  const [data, setData] = useState<WorkspaceResponse | null>(null),
    [plan, setPlan] = useState<SemesterPlan | null>(null);
  const [error, setError] = useState(''),
    [pending, setPending] = useState(false),
    [dirty, setDirty] = useState(false);
  const [retry, setRetry] = useState(0);
  const [previousSelection, setPreviousSelection] =
    useState<WorkspaceResponse['previousTeachingSelection']>(null);
  const [picker, setPicker] = useState<number | null>(null),
    [query, setQuery] = useState(''),
    [selected, setSelected] = useState<string[]>([]);
  const [curriculum, setCurriculum] = useState<{
      courses: Pick<
        CatalogCourse,
        'code' | 'name' | 'credits' | 'classifications'
      >[];
      program: { id: string } | null;
    } | null>(null),
    [curriculumError, setCurriculumError] = useState('');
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
          setPreviousSelection(value.previousTeachingSelection);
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
  useEffect(() => {
    let active = true;
    api<NonNullable<typeof curriculum>>('/academic/curriculum')
      .then((value) => {
        if (active) {
          setCurriculum(value);
          setCurriculumError('');
        }
      })
      .catch((e: Error) => {
        if (active) {
          setCurriculum(null);
          setCurriculumError(e.message);
        }
      });
    return () => {
      active = false;
    };
  }, [profileVersion, retry]);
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
    if (!plan || !data) return;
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
  const selectedProgramId = plan?.teaching?.programId;
  const selectedSpecializationId = plan?.teaching?.specializationId;
  const resolved = useMemo(() => {
    if (!selectedProgramId) return null;
    try {
      return resolveTeaching(
        teachingPlans,
        selectedProgramId,
        selectedSpecializationId,
      );
    } catch {
      return null;
    }
  }, [selectedProgramId, selectedSpecializationId]);
  const pickerCourses = useMemo(
    () =>
      resolved
        ? [
            ...new Map(
              resolved.semesters.flatMap((s) =>
                s.entries
                  .filter(
                    (e) => e.code && ['course', 'special'].includes(e.type),
                  )
                  .map(
                    (e) =>
                      [
                        e.code!,
                        {
                          code: e.code!,
                          name: e.label,
                          credits: e.credits,
                          classifications:
                            [] as CatalogCourse['classifications'],
                        },
                      ] as const,
                  ),
              ),
            ).values(),
          ]
        : selectedProgramId
          ? []
          : (curriculum?.courses ?? []),
    [resolved, curriculum, selectedProgramId],
  );
  const matching =
    pickerCourses.filter((c) =>
      `${c.code} ${c.name}`
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .includes(
          query
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase(),
        ),
    ) ?? [];
  function addSelected() {
    if (!plan || picker === null) return;
    const additions = pickerCourses
      .filter((c) => selected.includes(c.code))
      .map((c) => {
        const sourceSemester = resolved?.semesters.find((s) =>
          s.entries.some((e) => e.code === c.code),
        );
        const sourceEntry = sourceSemester?.entries.find(
          (e) => e.code === c.code,
        );
        if (resolved && sourceSemester && sourceEntry) {
          return {
            ...teachingAttempt(
              teachingPlans,
              resolved.program,
              sourceSemester,
              sourceEntry,
            ),
            semester: picker!,
          };
        }
        const conditional = ['ME001', 'PE231', 'PE232'].includes(c.code);
        const context = c.classifications.find(
          (x) => x.programId === curriculum?.program?.id,
        );
        return {
          ...newAttempt(picker),
          kind: conditional ? ('conditional' as const) : ('numeric' as const),
          courseCode: c.code,
          courseName: c.name,
          credits: context?.credits ?? c.credits ?? 0,
          catalogCode: c.code,
          programId: curriculum?.program?.id ?? null,
          attemptType: plan.attempts.some(
            (a) => (a.catalogCode ?? a.courseCode) === c.code,
          )
            ? ('retake' as const)
            : ('initial' as const),
        };
      });
    if (additions.some((a) => a.kind === 'numeric' && a.credits <= 0)) {
      setError('Môn chưa có tín chỉ đã xác minh. Hãy dùng nhập thủ công.');
      return;
    }
    if (
      additions.some((a) =>
        plan.attempts.some(
          (old) => (old.catalogCode ?? old.courseCode) === a.catalogCode,
        ),
      ) &&
      !window.confirm(
        'Môn này đã có trong kế hoạch. Bạn muốn thêm một lần học khác?',
      )
    )
      return;
    change({ ...plan, attempts: [...plan.attempts, ...additions] });
    setPicker(null);
    setSelected([]);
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
      <p className="field-help" role="status">
        {dirty
          ? 'Có thay đổi chưa lưu. Bấm Lưu kế hoạch trước khi chuyển trang.'
          : 'Điểm thực tế được ưu tiên; điểm dự kiến chỉ dùng cho mô phỏng.'}
      </p>
      <p className="field-help semester-policy">
        Mô phỏng cá nhân theo quy tắc được cung cấp, chưa xác minh quy chế UIT
        hiện hành. Điểm thực tế do bạn tự nhập; điểm dự kiến là giả định. Kết
        quả hè nhập vào kỳ 2 cùng năm.
      </p>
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
          <TeachingPlanSelector
            previousSelection={previousSelection}
            plan={plan}
            disabled={dirty || pending}
            hasLegacy={legacyRecords.length > 0}
            onApply={async (programId, specializationId, confirmMerge) => {
              if (!data || pending || dirty) return false;
              setPending(true);
              setError('');
              try {
                const next = await api<WorkspaceResponse>(
                  '/academic/teaching-plan',
                  'PUT',
                  {
                    programId,
                    specializationId,
                    revision: data.revision,
                    confirmMerge,
                  },
                );
                setData(next);
                setPlan(next.plan);
                setDirty(false);
                setPicker(null);
                setSelected([]);
                setQuery('');
                notify('Đã lưu ngành học và kế hoạch gợi ý trên thiết bị.');
                return true;
              } catch (issue) {
                setError(
                  issue instanceof Error
                    ? issue.message
                    : 'Không thể lưu kế hoạch.',
                );
                return false;
              } finally {
                setPending(false);
              }
            }}
          />
          {plan.teaching && !resolved && (
            <p className="warning-callout">
              Nguồn của kế hoạch đã lưu chưa được hỗ trợ trong phiên bản này.
              Các môn và điểm cá nhân vẫn được giữ; bạn có thể xuất sao lưu hoặc
              tiếp tục chỉnh sửa thủ công.
            </p>
          )}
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
                                  <strong>{a.courseCode}</strong>
                                  <small>{a.courseName}</small>
                                  {resolved &&
                                    a.teachingOrigin &&
                                    !resolved.semesters.some((s) =>
                                      s.entries.some(
                                        (e) =>
                                          e.id === a.teachingOrigin?.entryId,
                                      ),
                                    ) && (
                                      <small className="field-help">
                                        Giữ từ lựa chọn cũ · chưa đối chiếu công
                                        nhận
                                      </small>
                                    )}
                                  {resolved?.semesters.some((s) =>
                                    s.entries.some(
                                      (e) =>
                                        e.id === a.teachingOrigin?.entryId &&
                                        e.labelNeedsReview,
                                    ),
                                  ) && (
                                    <small className="field-help">
                                      Tên môn nguồn cần đối chiếu; giữ nguyên mã
                                      môn
                                    </small>
                                  )}
                                  <small>
                                    {a.teachingOrigin
                                      ? a.semester !==
                                          a.teachingOrigin.semester ||
                                        a.courseCode !==
                                          a.teachingOrigin.code ||
                                        a.courseName !==
                                          a.teachingOrigin.label ||
                                        a.credits !==
                                          (a.teachingOrigin.credits ?? 0)
                                        ? 'Đã chỉnh sửa gợi ý'
                                        : 'Gợi ý giảng dạy'
                                      : a.catalogCode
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
                                      aria-label={`Kết quả ${a.courseCode}`}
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
                                      aria-label={
                                        'Điểm ' +
                                        (gradeField(a, currentSemester) ===
                                        'actual'
                                          ? 'thực tế'
                                          : 'dự kiến') +
                                        ' ' +
                                        a.courseCode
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
                                      className="semester-grade-type"
                                      aria-label={
                                        'Chọn loại điểm ' + a.courseCode
                                      }
                                      onClick={() => editAttempt(a)}
                                    >
                                      {gradeField(a, currentSemester) ===
                                      'actual'
                                        ? 'Thực tế'
                                        : 'Dự kiến'}{' '}
                                      <span aria-hidden="true">⌄</span>
                                    </button>
                                  </td>
                                )}
                                <td>
                                  <button
                                    className="text-link"
                                    aria-label={`Sửa lần học ${a.courseCode}`}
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
                    <TeachingSemester
                      plan={plan}
                      term={term}
                      pending={pending}
                      onChange={change}
                      onError={setError}
                      onPicker={(query) => {
                        setPicker(term);
                        setQuery(query);
                        setSelected([]);
                      }}
                    />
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
                  Còn môn chưa nhập điểm dự kiến. Kết quả dự kiến hiện chỉ là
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
        open={picker !== null}
        onOpenChange={(open) => {
          if (!open) setPicker(null);
        }}
        title={`Thêm môn học · ${picker ? termName(picker) : ''}`}
        description="Chọn môn thuộc chương trình đang lưu hoặc nhập môn cá nhân. Thao tác này không đăng ký lớp hoặc tạo điểm thực tế."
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
          {curriculumError && (
            <p role="alert" className="form-error">
              {curriculumError}
            </p>
          )}
          {error && (
            <p role="alert" className="form-error">
              {error}
            </p>
          )}
          {!pickerCourses.length && (
            <p>
              Chưa có chương trình phù hợp đã nhập. Bạn vẫn có thể nhập môn thủ
              công.
            </p>
          )}
          <div className="course-picker-list">
            {matching.map((c) => (
              <label className="checkbox-label" key={c.code}>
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
                    {c.classifications.find(
                      (x) => x.programId === curriculum?.program?.id,
                    )?.credits ??
                      c.credits ??
                      'Chưa có'}{' '}
                    TC ·{' '}
                    {requirementLabel(
                      c.classifications.find(
                        (x) => x.programId === curriculum?.program?.id,
                      )?.requirementType,
                    )}
                  </small>
                </span>
              </label>
            ))}
          </div>
          {pickerCourses.length && !matching.length ? (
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
              disabled={!selected.length}
              onClick={addSelected}
            >
              Thêm {selected.length} môn đã chọn
            </button>
          </div>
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
              if (
                !exists &&
                plan.attempts.some(
                  (a) =>
                    (a.catalogCode ?? a.courseCode).trim().toUpperCase() ===
                    (draft.catalogCode ?? draft.courseCode)
                      .trim()
                      .toUpperCase(),
                ) &&
                !window.confirm(
                  'Môn này đã có trong kế hoạch. Bạn muốn thêm một lần học khác?',
                )
              )
                return;
              try {
                const next = validatePlan({
                  ...plan,
                  attempts: [
                    ...plan.attempts.filter((a) => a.id !== draft.id),
                    draft,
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
              <fieldset className="semester-grade-editor">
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
              Mã môn
              <input
                required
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
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={draft.lectureCredits !== null}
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
                min={draft.kind === 'conditional' ? 0 : 0.01}
                max={100}
                step="0.01"
                readOnly={draft.lectureCredits !== null}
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
                      e.target.value === 'conditional' ? 0 : draft.credits || 3,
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
