'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { normalizeCourseText } from '../../../backend/src/course-catalog/catalog.rules';
import type { CurriculumDetail } from '../../../backend/src/curricula/curriculum.presentation';
import type { CurriculumSelectionInput } from '../../../backend/src/curricula/curriculum.rules';
import type { SemesterPlan } from '../../../backend/src/academic/semester-plan.rules';
import './curriculum-browser.css';

interface Option {
  id: string;
  versionId: string;
  name: string;
  courseCount: number;
}
interface Saved {
  revision: number;
  selection: (CurriculumSelectionInput & { curriculumId: string }) | null;
  assessment: {
    seminarCredits: number | null;
    seminarCreditRequirement: number | null;
    seminarCreditState: string;
    requiresReview: boolean;
    graduationEligibility: string;
  } | null;
}
type Course = CurriculumDetail['courses'][number];
const typeLabel = (t: string) =>
  (
    Object({
      compulsory: 'Bắt buộc',
      elective: 'Tự chọn',
      free_elective: 'Tự chọn tự do',
      graduation_option: 'Tùy chọn tốt nghiệp',
      conditional: 'Chọn theo phương án',
    }) as Record<string, string>
  )[t] ?? 'Chưa rõ phân loại';
export function CurriculumBrowser({
  plan,
  onAdd,
}: {
  plan: SemesterPlan;
  onAdd: (course: Course, semester: number, curriculumId: string) => void;
}) {
  const [options, setOptions] = useState<Option[]>([]),
    [saved, setSaved] = useState<Saved | null>(null),
    [draft, setDraft] = useState<
      (CurriculumSelectionInput & { curriculumId: string }) | null
    >(null);
  const [detail, setDetail] = useState<CurriculumDetail | null>(null),
    [error, setError] = useState(''),
    [message, setMessage] = useState(''),
    [pending, setPending] = useState(false),
    [retry, setRetry] = useState(0);
  const [query, setQuery] = useState(''),
    [semester, setSemester] = useState(1);
  useEffect(() => {
    let active = true;
    Promise.all([
      api<Option[]>('/curricula'),
      api<Saved>('/academic/curriculum-selection'),
    ])
      .then(([list, value]) => {
        if (active) {
          setOptions(list);
          setSaved(value);
          setDraft(value.selection);
          setError('');
        }
      })
      .catch((e: Error) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [retry]);
  const id = draft?.curriculumId,
    version = draft?.versionId,
    spec = draft?.specializationId ?? '';
  useEffect(() => {
    let active = true;
    if (!id || !version) return;
    api<CurriculumDetail>(
      `/curricula/${encodeURIComponent(id)}?versionId=${encodeURIComponent(version)}&specializationId=${encodeURIComponent(spec)}`,
    )
      .then((d) => {
        if (active) {
          setDetail(d);
          setError('');
        }
      })
      .catch((e: Error) => {
        if (active) {
          setDetail(null);
          setError(e.message);
        }
      });
    return () => {
      active = false;
    };
  }, [id, version, spec, retry]);
  const current =
    detail && detail.id === id && detail.versionId === version ? detail : null;
  const matchingSaved =
    !!saved?.selection &&
    saved.selection.versionId === version &&
    saved.selection.specializationId === spec;
  const dirty =
    JSON.stringify(draft) !== JSON.stringify(saved?.selection ?? null);
  const choose = (v: string) => {
    const o = options.find((o) => o.versionId === v);
    setDetail(null);
    setMessage('');
    setDraft(
      o
        ? {
            curriculumId: o.id,
            versionId: o.versionId,
            specializationId: '',
            pathwayId: '',
            seminarCourseCodes: [],
            allocations: [],
          }
        : null,
    );
  };
  async function save() {
    if (!draft || !saved) return;
    const changing =
      !!saved.selection &&
      (saved.selection.versionId !== draft.versionId ||
        saved.selection.specializationId !== draft.specializationId);
    if (
      changing &&
      !window.confirm(
        'Đổi chương trình hoặc chuyên ngành chỉ thay đổi yêu cầu đang xem. Kế hoạch, môn đã học và điểm được giữ nguyên. Tiếp tục?',
      )
    )
      return;
    setPending(true);
    setError('');
    setMessage('');
    try {
      const { curriculumId, ...input } = draft;
      void curriculumId;
      const value = await api<Saved>('/academic/curriculum-selection', 'PUT', {
        ...input,
        revision: saved.revision,
        confirmChange: changing,
      });
      setSaved(value);
      setDraft(value.selection);
      setMessage(
        'Đã lưu lựa chọn chương trình. Kế hoạch học kỳ được lưu riêng.',
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không thể lưu lựa chọn.');
    } finally {
      setPending(false);
    }
  }
  const pathway = current?.pathways.find(
    (p) => p.pathway_id === draft?.pathwayId,
  );
  const seminarCodes = pathway?.choose_courses?.eligible_course_codes ?? [];
  const seminarCredits = (draft?.seminarCourseCodes ?? []).reduce(
    (n, c) => n + (current?.courses.find((m) => m.code === c)?.credits ?? 0),
    0,
  );
  function groupView(
    group: NonNullable<typeof current>['groups'][number],
    depth = 0,
  ) {
    if (!current || !draft) return null;
    const rows = current.courses.filter(
      (c) =>
        c.groupIds.includes(group.id) &&
        normalizeCourseText(c.code + ' ' + c.name).includes(
          normalizeCourseText(query),
        ),
    );
    const children = current.groups.filter((g) => g.parentId === group.id);
    const allocated = draft.allocations.filter(
      (a) =>
        a.groupId === group.id &&
        !draft.seminarCourseCodes.includes(a.courseCode),
    );
    const planned = allocated.reduce(
      (n, a) =>
        n +
        (plan.attempts.some(
          (p) => (p.catalogCode ?? p.courseCode) === a.courseCode,
        )
          ? (current.courses.find((c) => c.code === a.courseCode)?.credits ?? 0)
          : 0),
      0,
    );
    return (
      <details
        className="curriculum-group"
        key={group.id}
        open={query ? true : undefined}
        data-depth={depth}
      >
        <summary>
          {group.name}{' '}
          <span>
            {group.credits === null
              ? 'Chưa có mức tín chỉ riêng'
              : `${group.kind === 'pool' ? 'Tối thiểu ' : ''}${group.credits} TC`}
          </span>
        </summary>
        {planned > 0 && (
          <p className="field-help">
            Đã phân bổ vào kế hoạch cho nhóm này: {planned} TC (không phải kết
            quả hoàn thành).
          </p>
        )}
        {rows.length > 0 && (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Môn học</th>
                  <th>Tín chỉ</th>
                  <th>Loại / trạng thái</th>
                  <th>Phân bổ</th>
                  <th>Kế hoạch</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => {
                  const attempts = plan.attempts.filter(
                    (p) => (p.catalogCode ?? p.courseCode) === c.code,
                  );
                  const completed = attempts.some((p) =>
                    p.kind === 'conditional'
                      ? p.result === 'passed'
                      : p.actual !== null && p.actual >= 5,
                  );
                  return (
                    <tr key={c.code}>
                      <td>
                        <strong>{c.code}</strong>
                        <br />
                        {c.name}
                      </td>
                      <td>
                        {c.credits === null ? 'Chưa rõ' : `${c.credits} TC`}
                      </td>
                      <td>
                        {typeLabel(c.type)}
                        {attempts.length > 0 && (
                          <small>
                            {completed
                              ? 'Đã hoàn thành (tự nhập)'
                              : attempts.some((p) => p.actual !== null)
                                ? 'Đã nhập kết quả'
                                : 'Trong kế hoạch'}
                          </small>
                        )}
                      </td>
                      <td>
                        <select
                          aria-label={`Phân bổ tín chỉ ${c.code} tại ${group.name}`}
                          value={
                            draft.allocations.find(
                              (a) => a.courseCode === c.code,
                            )?.groupId ?? ''
                          }
                          disabled={
                            pending || draft.seminarCourseCodes.includes(c.code)
                          }
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              allocations: [
                                ...draft.allocations.filter(
                                  (a) => a.courseCode !== c.code,
                                ),
                                ...(e.target.value
                                  ? [
                                      {
                                        courseCode: c.code,
                                        groupId: e.target.value,
                                      },
                                    ]
                                  : []),
                              ],
                            })
                          }
                        >
                          <option value="">Chưa phân bổ</option>
                          {current.groups
                            .filter((g) => c.groupIds.includes(g.id))
                            .map((g) => (
                              <option key={g.id} value={g.id}>
                                {g.name}
                              </option>
                            ))}
                        </select>
                      </td>
                      <td>
                        <button
                          className="button secondary"
                          disabled={
                            !matchingSaved ||
                            pending ||
                            c.credits === null ||
                            (c.credits === 0 &&
                              !['ME001', 'PE231', 'PE232'].includes(c.code))
                          }
                          onClick={() => onAdd(c, semester, current.id)}
                        >
                          Thêm {c.code}
                        </button>
                        {c.credits === null && (
                          <small>
                            Cần đối chiếu tín chỉ; dùng nhập thủ công khi có
                            nguồn.
                          </small>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {!rows.length && !children.length && (
          <p className="field-help">
            {query
              ? 'Không có môn phù hợp.'
              : 'Chưa có danh sách môn đầy đủ; môn ngoài danh sách cần được xét duyệt.'}
          </p>
        )}
        {children.map((g) => groupView(g, depth + 1))}
        {group.source && (
          <details className="curriculum-source">
            <summary>Nguồn tham khảo</summary>
            <p>
              {group.source.document}, dòng{' '}
              {String(group.source.lineStart ?? 'chưa rõ')}
            </p>
            <p>{String(group.source.excerpt ?? '')}</p>
          </details>
        )}
      </details>
    );
  }
  return (
    <section
      className="panel curriculum-browser"
      aria-label="Chương trình đào tạo tham khảo"
    >
      <h2>Chương trình đào tạo tham khảo</h2>
      <p className="field-help">
        Chưa xác minh khóa áp dụng. Lựa chọn này độc lập với hồ sơ theo khóa;
        không tự chuyển môn vào học kỳ và không xác nhận đủ điều kiện tốt
        nghiệp.
      </p>
      {error && (
        <div role="alert">
          <p className="form-error">{error}</p>
          <button
            className="button secondary"
            onClick={() => {
              if (
                !dirty ||
                window.confirm(
                  'Tải lại sẽ bỏ thay đổi lựa chọn chưa lưu. Tiếp tục?',
                )
              )
                setRetry((n) => n + 1);
            }}
          >
            Tải lại chương trình
          </button>
        </div>
      )}
      {!saved && !error && <p role="status">Đang tải chương trình…</p>}
      <div className="curriculum-controls">
        <label>
          Chương trình tham khảo
          <select
            value={version ?? ''}
            disabled={pending || !saved}
            onChange={(e) => choose(e.target.value)}
          >
            <option value="">Chưa chọn chương trình</option>
            {saved?.selection &&
              !options.some(
                (o) => o.versionId === saved.selection?.versionId,
              ) && (
                <option value={saved.selection.versionId}>
                  Bản dữ liệu đã lưu (giữ lịch sử)
                </option>
              )}
            {options.map((o) => (
              <option key={o.id} value={o.versionId}>
                {o.name}
              </option>
            ))}
          </select>
        </label>
        {current && current.specializations.length > 0 && (
          <label>
            Chuyên ngành tham khảo
            <select
              value={spec}
              disabled={pending}
              onChange={(e) => {
                if (draft) {
                  setDetail(null);
                  setDraft({
                    ...draft,
                    specializationId: e.target.value,
                    pathwayId: '',
                    seminarCourseCodes: [],
                    allocations: [],
                  });
                }
              }}
            >
              <option value="">Chưa chọn chuyên ngành</option>
              {current.specializations.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {draft && (
          <button
            className="button primary"
            disabled={pending || !dirty}
            onClick={save}
          >
            {pending ? 'Đang lưu…' : 'Lưu lựa chọn chương trình'}
          </button>
        )}
      </div>
      {message && <p role="status">{message}</p>}
      {!draft && saved && (
        <p>
          Chọn chương trình để xem nhóm kiến thức và thêm môn vào kế hoạch cá
          nhân.
        </p>
      )}
      {draft && !current && !error && (
        <p role="status">Đang tải nhóm kiến thức…</p>
      )}
      {current && draft && (
        <>
          <p>
            {current.courses.length} môn trong phạm vi đang xem
            {current.declaredCredits !== null
              ? ` · Tổng khai báo: ${current.declaredCredits} TC`
              : ''}
            .
          </p>
          {current.specializations.length > 0 && !spec && (
            <p className="warning-callout">
              Chọn một chuyên ngành để xem môn bắt buộc của chuyên ngành đó.
              Không cộng yêu cầu của cả hai chuyên ngành.
            </p>
          )}
          <div className="curriculum-controls">
            <label>
              Tìm môn trong chương trình
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <label>
              Học kỳ dự kiến
              <select
                value={semester}
                onChange={(e) => setSemester(Number(e.target.value))}
              >
                {Array.from({ length: plan.semesterCount }, (_, i) => (
                  <option key={i} value={i + 1}>
                    Kỳ {(i + 1) % 2 ? 1 : 2} – Năm {Math.ceil((i + 1) / 2)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {!matchingSaved && (
            <p className="field-help">
              Lưu lựa chọn chương trình trước khi thêm môn. Môn được thêm vẫn
              cần bấm “Lưu kế hoạch”.
            </p>
          )}
          <div>
            {current.groups.filter((g) => !g.parentId).map((g) => groupView(g))}
          </div>
          <details>
            <summary>Yêu cầu và điều kiện cần đối chiếu</summary>
            {current.requirements.map((r) => (
              <div className="curriculum-rule" key={r.id}>
                <p>
                  {r.description
                    ? String(r.description)
                    : (current.groups.find((g) => g.id === r.groupId)?.name ??
                      'Yêu cầu lựa chọn theo chương trình')}
                  {r.minimumCredits !== null
                    ? ` · ${String(r.minimumCredits)} TC`
                    : ''}
                </p>
                <small>
                  {r.verificationStatus === 'source_supported' ||
                  r.verificationStatus === 'user_confirmed'
                    ? 'Có căn cứ trong nguồn; vẫn cần đối chiếu khóa áp dụng.'
                    : 'Chưa đủ cơ sở tính hoàn thành tự động.'}
                </small>
                {r.options.length > 0 && (
                  <p>
                    Chọn một trong: {r.options.join(' hoặc ')}
                    {r.creditsRequired !== null
                      ? ` · ${String(r.creditsRequired)} TC cho cả phương án`
                      : ''}
                    .
                  </p>
                )}
                {r.eligibilityPolicy && (
                  <p className="field-help">
                    {String(
                      (r.eligibilityPolicy as { text?: string }).text ??
                        'Môn ngoài danh sách cần xét duyệt; không tính trùng môn tương đương.',
                    )}
                  </p>
                )}
              </div>
            ))}
          </details>
          <div className="curriculum-pathways">
            <h3>Phương án tốt nghiệp</h3>
            {current.companions.map((c) => (
              <p key={c.group_id}>
                {c.course_codes.join(', ')} · {c.credits} TC ·{' '}
                {c.role === 'mandatory_companion'
                  ? 'Bắt buộc kèm phương án tốt nghiệp'
                  : 'Trạng thái cần đối chiếu'}
              </p>
            ))}
            <label>
              Phương án dự kiến
              <select
                value={draft.pathwayId}
                disabled={pending}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    pathwayId: e.target.value,
                    seminarCourseCodes: [],
                  })
                }
              >
                <option value="">Chưa chọn phương án</option>
                {current.pathways.map((p) => (
                  <option key={p.pathway_id} value={p.pathway_id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </label>
            {pathway && (
              <>
                {!['source_supported', 'user_confirmed'].includes(
                  pathway.verification_status,
                ) && (
                  <p className="warning-callout">
                    Phương án còn thông tin cần đối chiếu; không dùng để tự xác
                    nhận hoàn thành.
                  </p>
                )}
                <p>
                  Môn yêu cầu:{' '}
                  {pathway.required_course_codes.length
                    ? pathway.required_course_codes.join(', ')
                    : 'Chưa xác minh danh sách'}
                  {pathway.credits_required !== null
                    ? ` · ${pathway.credits_required} TC theo phương án`
                    : ''}
                  .
                </p>
                {pathway.choose_courses && (
                  <fieldset>
                    <legend>Chuyên đề đủ điều kiện trong danh sách</legend>
                    {seminarCodes.map((code) => (
                      <label className="curriculum-check" key={code}>
                        <input
                          type="checkbox"
                          checked={draft.seminarCourseCodes.includes(code)}
                          disabled={pending}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              seminarCourseCodes: e.target.checked
                                ? [...draft.seminarCourseCodes, code]
                                : draft.seminarCourseCodes.filter(
                                    (c) => c !== code,
                                  ),
                              allocations: draft.allocations.filter(
                                (a) => a.courseCode !== code,
                              ),
                            })
                          }
                        />
                        {code} ·{' '}
                        {current.courses.find((c) => c.code === code)
                          ?.credits ?? 'Chưa rõ'}{' '}
                        TC
                      </label>
                    ))}
                    <p>
                      Đã chọn {seminarCredits} TC chuyên đề · yêu cầu{' '}
                      {pathway.choose_courses.minimum_credits ??
                        pathway.choose_courses.credits_each ??
                        (pathway.choose_courses.min_courses
                          ? `tối thiểu ${pathway.choose_courses.min_courses} môn`
                          : 'chưa đủ dữ liệu để tính tự động')}
                      {pathway.choose_courses.minimum_credits ||
                      pathway.choose_courses.credits_each
                        ? ' TC'
                        : ''}
                      .
                    </p>
                    {pathway.choose_courses.combination_requires_review && (
                      <p className="warning-callout">
                        Một môn 3 TC không đủ yêu cầu 4 TC. Cách phối hợp nhiều
                        chuyên đề và điều kiện công nhận cần được đối chiếu.
                      </p>
                    )}
                    <p className="field-help">
                      Môn được chọn làm chuyên đề không đồng thời tính vào nhóm
                      tín chỉ khác.
                    </p>
                  </fieldset>
                )}
              </>
            )}
            <p className="field-help">
              Không tự xét điều kiện đăng ký khóa luận, công nhận môn ngoài danh
              sách hoặc đủ điều kiện tốt nghiệp.
            </p>
          </div>
          <details>
            <summary>
              Các vấn đề học tập còn mở ({current.issues.length})
            </summary>
            {current.issues.map((i) => (
              <p key={i.id}>
                <strong>{i.title}</strong>
                <br />
                {i.description}
              </p>
            ))}
          </details>
        </>
      )}
    </section>
  );
}
