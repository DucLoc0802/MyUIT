'use client';
import {
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
} from 'react';
import { GlassLocation } from '../../shell/glass-workspace/glass-context';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, Search } from 'lucide-react';
import { useApp } from '../../shell/app-shell/app-provider';
import { PageHeading } from '../../components/ui';
import { api, ApiError } from '@/lib/api';
import {
  requirementLabel,
  type CatalogCourse,
  type CatalogOptions,
  type CatalogResult,
} from '@/features/course-catalog/course-catalog.presentation';
import './styles/course-catalog.css';
import { TechnologyTags } from './technology-badge';

const emptyOptions: CatalogOptions = {
  programs: [],
  recommendedProgramId: null,
};
const emptyResult: CatalogResult = {
  items: [],
  total: 0,
  catalogCount: 0,
  page: 1,
  pageSize: 20,
  contextRequired: false,
};
function useCatalogLocation() {
  const glass = useContext(GlassLocation);
  const [pending, startTransition] = useTransition();
  const router = useRouter(),
    pathname = usePathname(),
    standaloneParams = useSearchParams();
  const params = glass ? new URLSearchParams(glass.search) : standaloneParams;
  const query = params.toString();
  const update = (values: Record<string, string>) => {
    const next = new URLSearchParams(query);
    for (const [key, value] of Object.entries(values)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    if (glass) {
      glass.update(next.toString());
      return;
    }
    startTransition(() =>
      router.replace(`${pathname}${next.size ? '?' + next.toString() : ''}`, {
        scroll: false,
      }),
    );
  };
  return {
    params,
    query,
    update,
    pending,
    reset: () =>
      glass
        ? glass.update('')
        : startTransition(() => router.replace(pathname, { scroll: false })),
  };
}
export function CourseCatalog() {
  const { mode } = useApp();
  const { params, query, update, reset, pending } = useCatalogLocation();
  const [state, setState] = useState<{
    query: string;
    options: CatalogOptions;
    result: CatalogResult;
  } | null>(null);
  const [failure, setFailure] = useState<{
    query: string;
    message: string;
  } | null>(null);
  const [retry, setRetry] = useState(0);
  const optionsCache = useRef<{
    mode: typeof mode;
    value: Promise<CatalogOptions>;
  } | null>(null);
  useEffect(() => {
    let active = true;
    if (mode !== 'demo' && optionsCache.current?.mode !== mode) {
      const value = api<CatalogOptions>('/courses/options');
      optionsCache.current = { mode, value };
      void value.catch(() => {
        if (optionsCache.current?.value === value) optionsCache.current = null;
      });
    }
    const read =
      mode === 'demo'
        ? Promise.resolve([emptyOptions, emptyResult] as const)
        : Promise.all([
            optionsCache.current!.value,
            api<CatalogResult>(`/courses?${query}`),
          ]);
    read
      .then(([options, result]) => {
        if (active) {
          setState({ query, options, result });
          setFailure(null);
        }
      })
      .catch((error: unknown) => {
        if (active)
          setFailure({
            query,
            message:
              error instanceof Error
                ? error.message
                : 'Không thể tải danh mục môn học.',
          });
      });
    return () => {
      active = false;
    };
  }, [mode, query, retry]);
  const current = state?.query === query ? state : null;
  const error = failure?.query === query ? failure.message : '';
  const options = state?.options ?? emptyOptions,
    result = current?.result;
  const programId = params.get('programId') ?? '',
    major = params.get('major') ?? '';
  const groups =
    options.programs.find((p) => p.id === programId)?.knowledgeGroups ?? [];
  const type = params.get('requirementType') ?? 'all';
  return (
    <>
      <PageHeading
        eyebrow="THƯ VIỆN MÔN HỌC"
        title="Tra cứu môn học"
        description="Tìm hiểu nội dung, số tín chỉ và thông tin các môn học tại UIT."
      />
      <fieldset
        className="catalog-controls"
        disabled={pending}
        aria-label="Tra cứu và bộ lọc"
      >
        <form
          className="catalog-search"
          onSubmit={(event) => {
            event.preventDefault();
            const q = new FormData(event.currentTarget).get('q');
            update({ q: typeof q === 'string' ? q.trim() : '', page: '' });
          }}
        >
          <label className="sr-only" htmlFor="course-query">
            Tìm theo mã môn hoặc tên môn học
          </label>
          <Search size={19} aria-hidden="true" />
          <input
            key={params.get('q') ?? ''}
            id="course-query"
            name="q"
            type="search"
            maxLength={200}
            defaultValue={params.get('q') ?? ''}
            placeholder="Tìm theo mã môn hoặc tên môn học..."
          />
          <button className="button primary" type="submit">
            Tìm kiếm
          </button>
        </form>
        <div
          className="catalog-requirement"
          role="group"
          aria-label="Tính chất môn học"
        >
          {(['all', 'required', 'elective'] as const).map((value) => (
            <button
              key={value}
              className={`button ${type === value ? 'primary' : 'secondary'}`}
              aria-pressed={type === value}
              disabled={!programId && value !== 'all'}
              onClick={() =>
                update({
                  requirementType: value === 'all' ? '' : value,
                  page: '',
                })
              }
            >
              {value === 'all' ? 'Tất cả' : requirementLabel(value)}
            </button>
          ))}
        </div>
        <div className="catalog-filters">
          <label>
            Ngành học
            <span className="winter-control">
              <select
                value={major}
                onChange={(e) =>
                  update({
                    major: e.target.value,
                    programId: '',
                    knowledgeGroup: '',
                    requirementType: '',
                    page: '',
                  })
                }
              >
                <option value="">Tất cả ngành</option>
                {Array.from(new Set(options.programs.map((p) => p.major))).map(
                  (m) => (
                    <option key={m}>{m}</option>
                  ),
                )}
              </select>
            </span>
          </label>
          <label>
            Chương trình đào tạo
            <span className="winter-control">
              <select
                value={programId}
                onChange={(e) =>
                  update({
                    programId: e.target.value,
                    knowledgeGroup: '',
                    requirementType: '',
                    page: '',
                  })
                }
              >
                <option value="">Tất cả môn học</option>
                {options.programs
                  .filter((p) => !major || p.major === major)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.major} · {p.curriculumVersion}
                    </option>
                  ))}
              </select>
            </span>
          </label>
          <label>
            Nhóm kiến thức
            <span className="winter-control">
              <select
                value={params.get('knowledgeGroup') ?? ''}
                disabled={!programId}
                onChange={(e) =>
                  update({ knowledgeGroup: e.target.value, page: '' })
                }
              >
                <option value="">Tất cả nhóm</option>
                {groups.map((g) => (
                  <option key={g}>{g}</option>
                ))}
              </select>
            </span>
          </label>
          <button className="button secondary winter-button" onClick={reset}>
            Đặt lại bộ lọc
          </button>
        </div>
      </fieldset>
      {!programId && (
        <p className="catalog-context">
          Chọn chương trình đào tạo để xem phân loại bắt buộc/tự chọn và nhóm
          kiến thức. Thiếu dữ liệu được ghi là “Chưa có thông tin”.
        </p>
      )}
      {error ? (
        <div className="warning-callout" role="alert">
          <p>{error}</p>
          <button
            className="button secondary"
            onClick={() => setRetry((v) => v + 1)}
          >
            Thử lại
          </button>
        </div>
      ) : !result ? (
        <p role="status">Đang tải danh mục môn học…</p>
      ) : result.catalogCount === 0 ? (
        <div className="catalog-empty" role="status">
          <h2>Chưa có dữ liệu môn học được xác minh</h2>
          <p>Danh mục sẽ hiển thị khi thông tin môn học được bổ sung.</p>
        </div>
      ) : result.contextRequired ? (
        <p role="status" className="catalog-empty">
          Vui lòng chọn chương trình đào tạo để áp dụng bộ lọc này.
        </p>
      ) : result.items.length === 0 ? (
        <p role="status" className="catalog-empty">
          Không tìm thấy môn học phù hợp. Hãy đổi từ khóa hoặc đặt lại bộ lọc.
        </p>
      ) : (
        <>
          <p className="catalog-count" role="status">
            {result.total} môn học phù hợp
          </p>
          <ul className="catalog-list">
            {result.items.map((course) => (
              <li key={course.code}>
                <CourseCard
                  course={course}
                  programId={programId}
                  query={query}
                />
              </li>
            ))}
          </ul>
          <nav className="catalog-pagination" aria-label="Phân trang môn học">
            <button
              className="button secondary"
              disabled={pending || result.page <= 1}
              onClick={() => update({ page: String(result.page - 1) })}
            >
              Trang trước
            </button>
            <span>
              Trang {result.page} /{' '}
              {Math.max(1, Math.ceil(result.total / result.pageSize))}
            </span>
            <button
              className="button secondary"
              disabled={
                pending || result.page * result.pageSize >= result.total
              }
              onClick={() => update({ page: String(result.page + 1) })}
            >
              Trang sau
            </button>
          </nav>
        </>
      )}
    </>
  );
}
function CourseCard({
  course,
  programId,
  query,
}: {
  course: CatalogCourse;
  programId: string;
  query: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const [long, setLong] = useState(false);
  const description = useRef<HTMLParagraphElement>(null);
  const id = useId();
  useEffect(() => {
    const node = description.current;
    if (!node) return;
    const measure = () =>
      setLong(
        node.scrollHeight >
          parseFloat(getComputedStyle(node).lineHeight) * 6 + 2,
      );
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    measure();
    return () => observer.disconnect();
  }, [course.description]);
  const context = course.classifications.find((c) => c.programId === programId);
  const credits =
    context?.credits !== undefined ? context.credits : course.credits;
  return (
    <article className="catalog-card">
      <header>
        <span className="catalog-code">{course.code}</span>
        <h2>
          <Link
            aria-label={`${course.code} — ${course.name}`}
            href={`/courses/${encodeURIComponent(course.code)}${query ? '?' + query : ''}`}
          >
            {course.name}
          </Link>
        </h2>
        <TechnologyTags items={course.technologies ?? []} />
        <p className="catalog-metadata">
          <span>
            {credits === null
              ? 'Chưa có thông tin tín chỉ'
              : `${credits} tín chỉ`}
          </span>
          {context?.knowledgeGroup && <span>{context.knowledgeGroup}</span>}
          {context?.requirementType && (
            <span className="catalog-classification">
              {requirementLabel(context.requirementType)}
            </span>
          )}
        </p>
        {!!context?.specializations?.length && (
          <details className="field-help">
            <summary>Yêu cầu theo chuyên ngành</summary>
            {context.specializations.map((s) => (
              <p key={s.id}>
                {s.name}: {requirementLabel(s.requirementType)}
              </p>
            ))}
          </details>
        )}
      </header>
      <p
        ref={description}
        id={id}
        className={`catalog-description catalog-summary ${expanded ? 'expanded' : ''}`}
      >
        {course.description ?? 'Chưa có mô tả cho môn học này.'}
      </p>
      {long && (
        <button
          className="catalog-expand"
          aria-expanded={expanded}
          aria-controls={id}
          onClick={() => setExpanded((value) => !value)}
        >
          {expanded ? 'Thu gọn' : 'Xem thêm'}
          <span className="sr-only"> tóm tắt môn {course.code}</span>
        </button>
      )}
      <footer className="catalog-documents">
        <span>Tài liệu môn học</span>
        <small>Chưa có tài liệu</small>
      </footer>
    </article>
  );
}
export function CourseDetail({ code }: { code: string }) {
  const { mode } = useApp();
  const { params, query, update } = useCatalogLocation();
  const [state, setState] = useState<{
    course: CatalogCourse;
    options: CatalogOptions;
  } | null>(null);
  const [error, setError] = useState('');
  const [missing, setMissing] = useState(false),
    [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    if (mode === 'demo') return;
    Promise.all([
      api<CatalogCourse>(`/courses/${encodeURIComponent(code)}`),
      api<CatalogOptions>('/courses/options'),
    ])
      .then(([course, options]) => {
        if (active) {
          setState({ course, options });
          setError('');
          setMissing(false);
        }
      })
      .catch((issue: unknown) => {
        if (active) {
          setError(
            issue instanceof Error ? issue.message : 'Không thể tải môn học.',
          );
          setMissing(issue instanceof ApiError && issue.status === 404);
        }
      });
    return () => {
      active = false;
    };
  }, [code, mode, retry]);
  const back = (
    <Link className="back-link" href={`/courses${query ? '?' + query : ''}`}>
      <ArrowLeft size={16} />
      Về danh mục môn học
    </Link>
  );
  if (error || mode === 'demo')
    return (
      <>
        {back}
        <h1>
          {missing || mode === 'demo'
            ? 'Không tìm thấy môn học'
            : 'Không thể tải môn học'}
        </h1>
        <p role="alert">
          {error || 'Chưa có dữ liệu môn học trong bản trải nghiệm.'}
        </p>
        {!missing && mode !== 'demo' && (
          <button
            className="button secondary"
            onClick={() => setRetry((v) => v + 1)}
          >
            Thử lại
          </button>
        )}
      </>
    );
  if (!state)
    return (
      <>
        {back}
        <p role="status">Đang tải thông tin môn học…</p>
      </>
    );
  const { course, options } = state;
  const programId = params.get('programId') ?? '';
  const contexts = options.programs;
  const program = options.programs.find((p) => p.id === programId);
  const classification = course.classifications.find(
    (c) => c.programId === programId,
  );
  const credits =
    classification?.credits !== undefined
      ? classification.credits
      : course.credits;
  return (
    <div className="catalog-detail">
      {back}
      <PageHeading
        eyebrow={course.code}
        title={course.name}
        description={
          credits === null ? 'Chưa có thông tin tín chỉ' : `${credits} tín chỉ`
        }
      />
      <TechnologyTags items={course.technologies ?? []} />
      <section>
        <h2>Giới thiệu môn học</h2>
        <p className="catalog-description">
          {course.description ?? 'Chưa có mô tả cho môn học này.'}
        </p>
      </section>
      <section>
        <h2>Phân loại học phần</h2>
        <label className="catalog-program">
          Chương trình đào tạo
          <select
            value={programId}
            onChange={(e) =>
              update({
                programId: e.target.value,
                major: '',
                knowledgeGroup: '',
                page: '',
              })
            }
          >
            <option value="">Chọn chương trình</option>
            {contexts.map((p) => (
              <option value={p.id} key={p.id}>
                {p.major} · {p.curriculumVersion}
              </option>
            ))}
          </select>
        </label>
        <dl>
          <div>
            <dt>Ngành học</dt>
            <dd>{program?.major ?? 'Chưa có thông tin'}</dd>
          </div>
          <div>
            <dt>Phiên bản chương trình</dt>
            <dd>{program?.curriculumVersion ?? 'Chưa có thông tin'}</dd>
          </div>
          <div>
            <dt>Nhóm kiến thức</dt>
            <dd>
              {classification?.knowledgeGroups?.join(' · ') ||
                classification?.knowledgeGroup ||
                'Chưa có thông tin'}
            </dd>
          </div>
          <div>
            <dt>Tính chất môn học</dt>
            <dd>
              {classification?.specializations?.length
                ? 'Phụ thuộc chuyên ngành'
                : requirementLabel(classification?.requirementType)}
            </dd>
          </div>
        </dl>
        {!!classification?.specializations?.length && (
          <div>
            <h3>Yêu cầu theo chuyên ngành</h3>
            {classification.specializations.map((s) => (
              <p key={s.id}>
                {s.name}: {requirementLabel(s.requirementType)}
              </p>
            ))}
          </div>
        )}
        <details className="field-help">
          <summary>Chương trình có môn này</summary>
          <ul>
            {course.classifications.map((c) => {
              const p = options.programs.find((p) => p.id === c.programId);
              return p ? (
                <li key={c.programId}>
                  {p.major} · {p.curriculumVersion}
                </li>
              ) : null;
            })}
          </ul>
        </details>
      </section>
      <section>
        <h2>Điều kiện học phần</h2>
        {!programId && (
          <p className="muted">
            Chọn chương trình đào tạo để xem điều kiện đã xác minh.
          </p>
        )}
        <dl>
          {(
            [
              ['prerequisite', 'Môn tiên quyết'],
              ['prior', 'Môn học trước'],
              ['corequisite', 'Môn song hành'],
            ] as const
          ).map(([type, label]) => {
            const requirement = course.requirements.find(
              (r) => r.programId === programId && r.type === type,
            );
            return (
              <div key={type}>
                <dt>{label}</dt>
                <dd>
                  {!requirement
                    ? 'Chưa được xác minh'
                    : requirement.status === 'none'
                      ? 'Đã xác minh: không có yêu cầu'
                      : requirement.courseCodes.join(', ')}
                </dd>
              </div>
            );
          })}
        </dl>
      </section>
      <p className="muted">
        Thông tin do chủ dự án biên soạn và đối chiếu nguồn; không thay thế
        thông báo chính thức của trường.
      </p>
    </div>
  );
}
