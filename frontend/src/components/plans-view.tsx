'use client';
import Link from 'next/link';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarDays,
  TriangleAlert,
  Info,
  ChevronRight,
  Search,
  Upload,
  Save,
  FolderOpen,
  Check,
  CircleCheck,
  Layers,
  GraduationCap,
  Code2,
  X,
} from 'lucide-react';
import { api } from '@/lib/api';
import { shiftDate } from '@/lib/goals';
import type { DemoEvent } from '@/demo/fixtures';
import {
  creditEstimate,
  selectedSourceCredits,
  groupCourses,
  replaceSelection,
  type PlannerImport,
  type PlannerOccurrence,
  type PlannerPreview,
  type PlannerSection,
  type SavedPlan,
} from '@/lib/registration-planner';
import { useApp } from './app-provider';
import { EmptyState, Modal } from './ui';
import { GuideTrigger } from './guides/guide-trigger';
import { SemesterTimetable } from './semester-timetable';
import { semesterConflictIds } from '@/lib/semester-timetable';
import { selectionValidation } from '@/lib/section-groups';
import { CourseCodeTools } from './course-code-tools';
import { UitImportDialog } from './uit-import-dialog';
import { PlanComparisonDialog } from './plan-comparison-dialog';
import { useUpdateBlocker } from './use-update-blocker';
import { localImportPreview } from '@/lib/uit-import';
import { ConfirmationManagementDialog } from './confirmation-management-dialog';
import { RegistrationConfirmationDialog } from './registration-confirmation-dialog';
import type { LifecycleTarget } from '@/lib/registration-lifecycle';
import './registration-planner.css';

interface Draft {
  saved?: boolean;
  source: 'imported' | 'calendar';
  importId?: string;
  codes: string[];
  title: string;
  planId: string | null;
}
function manualSections(
  events: DemoEvent[],
  plan: SavedPlan | undefined,
): PlannerSection[] {
  const rows = new Map(
    events.map((e) => [e.seriesId ?? e.id, { ...e, id: e.seriesId ?? e.id }]),
  );
  for (const s of plan?.source === 'imported' ? [] : (plan?.sections ?? []))
    if (s.id && !rows.has(s.id))
      rows.set(s.id, {
        id: s.id,
        title: s.title,
        date: s.date ?? '',
        start: s.start ?? '',
        end: s.end ?? '',
        location: s.location ?? '',
        category: 'class',
      });
  return [...rows.values()].map((e) => ({
    code: e.id,
    courseCode: e.id,
    name: e.title,
    format: 'manual',
    theoryCode: '',
    lecturer: '',
    credits: '',
    semester: '',
    academicYear: '',
    startDate: e.date,
    endDate: e.recurrenceEnd ?? e.date,
    weekInterval: 1,
    scheduleStatus: 'fixed',
    meetings: [
      {
        weekday: 0,
        start: e.start,
        end: e.end,
        location: e.location,
        periods: [],
      },
    ],
    issues: [],
  }));
}
export function PlansView() {
  const { mode, user, today, notify, reload } = useApp();
  const [ready, setReady] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const [imported, setImported] = useState<PlannerImport | null>(null),
    [plans, setPlans] = useState<SavedPlan[]>([]),
    [calendar, setCalendar] = useState<DemoEvent[]>([]);
  const [source, setSource] = useState<'imported' | 'calendar'>('imported'),
    [codes, setCodes] = useState<string[]>([]),
    [title, setTitle] = useState('Phương án chưa đặt tên'),
    [planId, setPlanId] = useState<string | null>(null),
    [dirty, setDirty] = useState(false);
  const [catalog, setCatalog] = useState<PlannerOccurrence[]>([]),
    [scheduleLoading, setScheduleLoading] = useState(false),
    [scheduleError, setScheduleError] = useState(''),
    [scheduleRetry, setScheduleRetry] = useState(0),
    [scheduleId, setScheduleId] = useState('');
  const [preview, setPreview] = useState<PlannerPreview | null>(null),
    [previewLoading, setPreviewLoading] = useState(false),
    [previewError, setPreviewError] = useState(''),
    [previewErrorKey, setPreviewErrorKey] = useState(''),
    [previewRetry, setPreviewRetry] = useState(0),
    [manualPreview, setManualPreview] = useState<DemoEvent[]>([]),
    [resolvedKey, setResolvedKey] = useState('');
  const [search, setSearch] = useState(''),
    [filter, setFilter] = useState('all'),
    [expanded, setExpanded] = useState<Record<string, boolean>>({}),
    [selectedOnly, setSelectedOnly] = useState(false);
  const [tab, setTab] = useState<'selection' | 'calendar'>('selection');
  const [importOpen, setImportOpen] = useState(false),
    [savedOpen, setSavedOpen] = useState(false),
    [comparisonOpen, setComparisonOpen] = useState(false),
    [confirmPlan, setConfirmPlan] = useState<SavedPlan | null>(null);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [lifecycleTarget, setLifecycleTarget] =
    useState<LifecycleTarget | null>(null);
  const cache = useRef(new Map<string, PlannerOccurrence[]>());
  const catalogVersion = useRef(0);
  // Retain the previous local-first key so existing unsaved drafts are not stranded.
  const storageKey = user ? 'myuit:registration-draft:v1:local-user' : '';
  const activePlanKey = 'myuit:registration-active-plan:v1';
  const activePlan = plans.find((p) => p.id === planId);
  const sections = useMemo(
    () =>
      source === 'imported'
        ? (imported?.sections ?? [])
        : manualSections(calendar, activePlan),
    [source, imported, calendar, activePlan],
  );
  const byCode = useMemo(
    () => new Map(sections.map((s) => [s.code, s])),
    [sections],
  );
  const importSummary = useMemo(
    () =>
      imported
        ? {
            courses: new Set(imported.sections.map((s) => s.courseCode)).size,
            warnings: imported.sections.filter(
              (s) => s.issues.length || s.pairingIssues?.length,
            ).length,
          }
        : null,
    [imported],
  );
  const localPreview = useMemo(() => {
    if (!imported?.localSource || source !== 'imported') return null;
    try {
      return localImportPreview(imported, codes);
    } catch {
      return null;
    }
  }, [imported, source, codes]);
  const catalogIndex = useMemo(() => {
    const index = new Map<string, PlannerOccurrence[]>();
    for (const o of localPreview?.occurrences ?? catalog) {
      const values = index.get(o.code) ?? [];
      values.push(o);
      index.set(o.code, values);
    }
    return index;
  }, [catalog, localPreview]);
  const groups = useMemo(
    () =>
      groupCourses(
        selectedOnly
          ? sections.filter((s) => codes.includes(s.code))
          : sections,
        search,
        filter,
      ),
    [sections, codes, selectedOnly, search, filter],
  );
  const chosen = sections.filter((s) => codes.includes(s.code)),
    credit = creditEstimate(sections, codes),
    sourceCredits = selectedSourceCredits(sections, codes),
    limit = source === 'imported' ? 30 : 50;
  const saved = !dirty && !!planId;
  useUpdateBlocker(busy || dirty || importOpen || scheduleLoading || previewLoading);
  const confirmedCount = activePlan?.registeredCodes?.length ?? 0;
  const confirmed = confirmedCount > 0 || !!activePlan?.confirmed;
  const sourceId = source === 'imported' ? (imported?.id ?? '') : 'calendar',
    selectionKey = JSON.stringify([sourceId, [...codes].sort()]);
  async function fetchInitial() {
    const [latest, saved, events] = await Promise.all([
      api<PlannerImport | null>('/timetable-imports/latest'),
      api<SavedPlan[]>('/registration-plans'),
      api<{ items: DemoEvent[] }>(
        `/events?from=${shiftDate(today, -6)}&to=${shiftDate(today, 180)}`,
      ),
    ]);
    let restored: Draft | null = null;
    if (storageKey)
      try {
        const value: unknown = JSON.parse(
          sessionStorage.getItem(storageKey) ?? 'null',
        );
        if (
          value &&
          typeof value === 'object' &&
          'source' in value &&
          ['imported', 'calendar'].includes(String(value.source)) &&
          'codes' in value &&
          Array.isArray(value.codes) &&
          value.codes.every((c) => typeof c === 'string') &&
          'title' in value &&
          typeof value.title === 'string'
        )
          restored = value as Draft;
      } catch {
        /* Malformed browser storage never replaces API data. */
      }
    if (!restored)
      try {
        const activeId = localStorage.getItem(activePlanKey);
        const plan = saved.find((p) => p.id === activeId);
        if (plan)
          restored = {
            source: plan.source === 'imported' ? 'imported' : 'calendar',
            importId: plan.importId,
            codes: plan.sections.flatMap((s) =>
              s.code ? [s.code] : s.id ? [s.id] : [],
            ),
            title: plan.title,
            planId: plan.id,
            saved: true,
          };
      } catch {
        /* Saved plans remain available through the plan picker. */
      }
    const data =
      restored?.source === 'imported' &&
      restored.importId &&
      restored.importId !== latest?.id
        ? await api<PlannerImport>(`/timetable-imports/${restored.importId}`)
        : latest;
    return { data, saved, events, restored };
  }
  function adoptInitial({
    data,
    saved,
    events,
    restored,
  }: Awaited<ReturnType<typeof fetchInitial>>) {
    setError('');
    setImported(data);
    setPlans(saved);
    setCalendar(events.items.filter((e) => e.category === 'class'));
    if (restored) {
      setSource(restored.source);
      setCodes(
        restored.codes.slice(0, restored.source === 'imported' ? 30 : 50),
      );
      setTitle(restored.title);
      setPlanId(restored.planId ?? null);
      setDirty(!restored.saved);
    } else setSource('imported');
    setReady(true);
  }
  useEffect(() => {
    if (mode !== 'api' || !user) return;
    let active = true;
    const version = catalogVersion.current;
    void fetchInitial()
      .then((result) => {
        if (active && version === catalogVersion.current) adoptInitial(result);
      })
      .catch((issue: unknown) => {
        if (active && version === catalogVersion.current)
          setError(
            issue instanceof Error
              ? issue.message
              : 'Không tải được workspace.',
          );
      });
    return () => {
      active = false;
    };
    // Initial account load only: day changes must not overwrite an unsaved selection.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, user?.id]);
  useEffect(() => {
    if (!ready || !storageKey) return;
    try {
      if (!dirty) {
        sessionStorage.removeItem(storageKey);
        return;
      }
      sessionStorage.setItem(
        storageKey,
        JSON.stringify({
          source,
          importId: imported?.id,
          codes,
          title,
          planId,
        } satisfies Draft),
      );
    } catch {
      /* The draft still works when browser storage is unavailable. */
    }
  }, [
    ready,
    storageKey,
    dirty,
    source,
    imported?.id,
    imported?.localSource,
    codes,
    title,
    planId,
  ]);
  useEffect(() => {
    if (!imported?.id || imported.localSource) return;
    const id = imported.id;
    let active = true;
    const cached = cache.current.get(id);
    if (cached) {
      setCatalog(cached);
      setScheduleId(id);
      setScheduleLoading(false);
      setScheduleError('');
      return;
    }
    setScheduleLoading(true);
    setScheduleError('');
    api<{ occurrences: PlannerOccurrence[] }>(
      `/timetable-imports/${id}/schedule`,
    )
      .then((result) => {
        if (active) {
          cache.current.set(id, result.occurrences);
          setCatalog(result.occurrences);
          setScheduleId(id);
        }
      })
      .catch((issue: unknown) => {
        if (active)
          setScheduleError(
            issue instanceof Error
              ? issue.message
              : 'Không tải được lịch nguồn.',
          );
      })
      .finally(() => {
        if (active) setScheduleLoading(false);
      });
    return () => {
      active = false;
    };
  }, [imported?.id, imported?.localSource, scheduleRetry]);
  useEffect(() => {
    let active = true;
    if (imported?.localSource && source === 'imported') return;
    if (!codes.length) return;
    const timer = setTimeout(() => {
      setPreviewLoading(true);
      setPreviewError('');
      const request =
        source === 'imported'
          ? api<PlannerPreview>(
              `/timetable-imports/${sourceId}/preview`,
              'POST',
              { codes },
            )
          : api<{
              occurrences: DemoEvent[];
              conflicts: PlannerPreview['conflicts'];
              sectionValidation?: PlannerPreview['sectionValidation'];
            }>('/registration-plans/preview', 'POST', {
              title: 'Xem lịch',
              eventIds: codes,
            });
      void request
        .then((result) => {
          if (!active) return;
          if (source === 'calendar') {
            const value = result as {
              occurrences: DemoEvent[];
              conflicts: PlannerPreview['conflicts'];
              sectionValidation?: PlannerPreview['sectionValidation'];
            };
            setManualPreview(value.occurrences);
            setPreview({
              sectionValidation: value.sectionValidation,
              occurrences: [],
              conflicts: value.conflicts,
              unresolved: [],
              missingTheory: [],
              conflictCheckComplete: true,
            });
          } else setPreview(result as PlannerPreview);
          setResolvedKey(selectionKey);
        })
        .catch((issue: unknown) => {
          if (active) {
            setPreviewErrorKey(selectionKey);
            setPreviewError(
              issue instanceof Error
                ? issue.message
                : 'Không kiểm tra được xung đột.',
            );
          }
        })
        .finally(() => {
          if (active) setPreviewLoading(false);
        });
    }, 120);
    return () => {
      active = false;
      clearTimeout(timer);
    };
    // The stable key includes source and every selected code; a title edit cannot alter a schedule.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectionKey, previewRetry]);
  const events: DemoEvent[] =
    source === 'imported'
      ? (localPreview
          ? localPreview.occurrences
          : scheduleId === sourceId
            ? codes.flatMap((code) => catalogIndex.get(code) ?? [])
            : []
        ).map((o) => ({
          ...o,
          title: `${o.code} · ${byCode.get(o.code)?.name ?? ''}`,
          category: 'class',
          description: byCode.get(o.code)?.lecturer,
          timezone: 'Asia/Ho_Chi_Minh',
        }))
      : [
          ...new Map(
            [...calendar, ...manualPreview]
              .filter((e) => codes.includes(e.seriesId ?? e.id))
              .map((e) => [e.id, e]),
          ).values(),
        ];
  const currentPreview =
    localPreview ??
    (codes.length && resolvedKey === selectionKey ? preview : null);
  const conflictIds = [
    ...new Set([
      ...semesterConflictIds(events),
      ...(currentPreview?.conflicts.flatMap((c) => [c.first, c.second]) ?? []),
    ]),
  ];
  const sectionValidation =
    source === 'imported'
      ? selectionValidation(sections, codes)
      : currentPreview?.sectionValidation;
  async function perform(task: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await task();
    } catch (issue) {
      setError(
        issue instanceof Error ? issue.message : 'Không lưu được phương án.',
      );
    } finally {
      setBusy(false);
    }
  }
  function changeSelection(code: string) {
    let next = codes.includes(code)
      ? codes.filter((c) => c !== code)
      : [...codes, code];
    if (source === 'imported') {
      const change = replaceSelection(sections, codes, code);
      const linked = change.removed.filter(
        (c) =>
          byCode.get(c)?.component === 'practice' || byCode.get(c)?.theoryCode,
      );
      if (
        byCode.get(code)?.component === 'lecture' &&
        linked.length &&
        !window.confirm(
          `Thay lớp sẽ bỏ các lớp thực hành liên kết với lớp cũ: ${linked.join(', ')}. Tiếp tục?`,
        )
      )
        return;
      next = change.codes;
      if (change.removed.length)
        notify(`Đã thay ${change.removed.join(', ')} bằng ${code}.`);
    }
    if (next.length > limit) {
      notify(`Mỗi phương án tối đa ${limit} lớp.`);
      return;
    }
    if (imported?.localSource && source === 'imported') {
      try {
        localImportPreview(imported, next);
      } catch (issue) {
        notify(issue instanceof Error ? issue.message : 'Không xem được lịch.');
        return;
      }
    }
    if (activePlan?.registeredCodes?.length || activePlan?.confirmed) {
      setPlanId(null);
      setTitle(`${title} (bản sao)`.slice(0, 120));
    }
    setCodes(next);
    setDirty(true);
  }

  async function savePlan() {
    if (!codes.length || !title.trim()) return;
    await perform(async () => {
      let importId = sourceId;
      let persisted: PlannerImport | undefined;
      if (source === 'imported' && imported?.localSource) {
        persisted = await api<PlannerImport>(
          '/timetable-imports/normalized',
          'POST',
          {
            id: imported.id,
            fileName: imported.fileName,
            confirmedConventions: true,
            sections: imported.sections,
            sheets: imported.localSource,
            localSource: imported.localSource,
          },
        );
        importId = persisted.id;
      }
      const saved =
        source === 'imported'
          ? await api<SavedPlan>(
              planId
                ? `/registration-plans/imported/${planId}`
                : '/registration-plans/imported',
              planId ? 'PATCH' : 'POST',
              {
                title: title.trim(),
                importId,
                codes,
                expectedRevision: activePlan?.updatedAt,
              },
            )
          : await api<SavedPlan>('/registration-plans', 'POST', {
              title: title.trim(),
              eventIds: codes,
            });
      const enriched: SavedPlan = {
        ...saved,
        ...(source === 'imported'
          ? {
              source: 'imported',
              importId,
              registeredCodes: saved.sections
                .filter((s) => s.registered)
                .map((s) => s.code!),
            }
          : {}),
      };
      if (persisted) setImported(persisted);
      setPlans((current) => [
        enriched,
        ...current.filter((p) => p.id !== saved.id),
      ]);
      setPlanId(saved.id);
      try {
        localStorage.setItem(activePlanKey, saved.id);
      } catch {
        /* Plan data is already committed in IndexedDB. */
      }
      setDirty(false);
      notify('Đã lưu phương án. Chưa xác nhận đăng ký.');
    });
  }
  async function openPlan(plan: SavedPlan) {
    if (
      dirty &&
      !window.confirm('Mở phương án khác sẽ thay bản nháp chưa lưu. Tiếp tục?')
    )
      return;
    await perform(async () => {
      if (plan.source === 'imported') {
        setImported(
          plan.importId === imported?.id
            ? imported
            : await api<PlannerImport>(`/timetable-imports/${plan.importId}`),
        );
        setSource('imported');
        setCodes(plan.sections.map((s) => s.code!));
      } else {
        setSource('calendar');
        setCodes(plan.sections.map((s) => s.id!));
      }
      setTitle(plan.title);
      setPlanId(plan.id);
      try {
        localStorage.setItem(activePlanKey, plan.id);
      } catch {
        /* Optional active-plan preference only. */
      }
      setDirty(false);
      setSavedOpen(false);
      setSearch('');
      setFilter('all');
      setSelectedOnly(true);
      setExpanded({});
    });
  }
  if (mode === 'demo')
    return (
      <EmptyState
        icon={<CalendarDays size={24} />}
        title="Kế hoạch cần tài khoản"
        description="Đăng nhập để nhập tệp và lưu phương án thật."
        action={
          <Link className="button primary" href="/login">
            Đăng nhập
          </Link>
        }
      />
    );
  if (!ready)
    return (
      <div className="registration-planner">
        <h1>Đăng ký học phần</h1>
        {error ? (
          <div role="alert" className="warning-callout">
            {error}
            <button
              className="button secondary"
              onClick={() =>
                void fetchInitial()
                  .then(adoptInitial)
                  .catch((issue) => setError(String(issue)))
              }
            >
              Thử tải lại
            </button>
          </div>
        ) : (
          <p role="status">Đang tải phương án và danh mục lớp…</p>
        )}
        <button className="button secondary" onClick={() => setReady(true)}>
          Mở bản nháp cục bộ để nhập tệp
        </button>
      </div>
    );
  return (
    <div className="registration-planner">
      <div className="planner-controls">
        <header className="planner-toolbar">
          <div>
            <Link href="/calendar" className="text-link">
              ← Lịch của tôi
            </Link>
            <h1>Đăng ký học phần</h1>
          </div>
          <GuideTrigger guide="registration" />
        </header>
        <div className="planner-source-bar">
          <label>
            Tên kế hoạch
            <input
              value={title}
              disabled={busy}
              maxLength={120}
              onChange={(e) => {
                if (
                  activePlan?.registeredCodes?.length ||
                  activePlan?.confirmed
                )
                  setPlanId(null);
                setTitle(e.target.value);
                setDirty(true);
              }}
            />
          </label>
          <div className="planner-source-info">
            <strong>
              {source === 'calendar'
                ? 'Phương án cũ · Lịch cá nhân'
                : imported
                  ? `HK ${imported.sections[0]?.semester || '—'} · Năm học ${imported.sections[0]?.academicYear || '—'}`
                  : 'Chưa nhập thời khóa biểu'}
            </strong>
            <span
              title={source === 'imported' ? imported?.fileName : undefined}
            >
              {source === 'calendar'
                ? 'Đang xem nguồn của phương án cũ; lịch cá nhân vẫn được giữ.'
                : imported
                  ? `${imported.fileName} · ${imported.sections.length.toLocaleString('vi')} lớp`
                  : 'Nhập tệp UIT để bắt đầu chọn lớp.'}
            </span>
            {source === 'imported' &&
              imported?.localSource &&
              importSummary && (
                <span>
                  {importSummary.courses} môn · {importSummary.warnings} lớp có
                  cảnh báo · Danh mục đã lưu trên thiết bị
                </span>
              )}
          </div>
          <button
            className="button secondary"
            disabled={busy}
            onClick={() => setImportOpen(true)}
          >
            <Upload size={15} />
            {imported ? 'Đổi tệp' : 'Nhập tệp UIT'}
          </button>
          {source === 'calendar' && imported && (
            <button
              className="button secondary"
              disabled={busy}
              onClick={() => {
                if (
                  dirty &&
                  !window.confirm(
                    'Đổi nguồn sẽ thay bản nháp chưa lưu. Tiếp tục?',
                  )
                )
                  return;
                setSource('imported');
                setCodes([]);
                setPlanId(null);
                setTitle('Phương án mới');
                setDirty(false);
                setSearch('');
                setFilter('all');
                setSelectedOnly(false);
                setExpanded({});
              }}
            >
              Lập phương án từ tệp UIT
            </button>
          )}
        </div>
      </div>
      <dl
        className="planner-summary"
        aria-label="Tóm tắt phương án"
        aria-live="polite"
      >
        <div className="planner-stat" data-tone="selected">
          <dt>
            <Layers size={16} aria-hidden="true" />
            Lớp đã chọn
          </dt>
          <dd>Đã chọn {codes.length} lớp</dd>
          <small>Trong phương án hiện tại</small>
        </div>
        <div
          className="planner-stat planner-credit-stat"
          data-tone={sourceCredits.unknownClasses ? 'warning' : 'credits'}
        >
          <dt>
            <GraduationCap size={16} aria-hidden="true" />
            Tổng tín chỉ đã chọn
          </dt>
          <dd>
            {sourceCredits.unknownClasses === codes.length && codes.length > 0
              ? 'Chưa rõ tín chỉ'
              : `${sourceCredits.total.toLocaleString('vi', { maximumFractionDigits: 10 })} tín chỉ ${sourceCredits.unknownClasses ? 'đã biết' : credit.unknown ? 'theo lớp' : 'dự kiến'}`}
          </dd>
          <small>
            {sourceCredits.unknownClasses
              ? `${sourceCredits.unknownClasses} lớp chưa rõ SOTC · chưa đủ tổng`
              : credit.unknown
                ? 'Cộng SOTC từng lớp · chưa xác minh tổng môn LT/TH'
                : 'Theo SOTC trong tệp nguồn'}
          </small>
        </div>
        <div className="planner-stat" data-tone={saved ? 'saved' : 'warning'}>
          <dt>
            <Save size={16} aria-hidden="true" />
            Trạng thái phương án
          </dt>
          <dd>
            <span className="planner-state-chip">
              {dirty
                ? 'Chưa lưu phương án'
                : planId
                  ? 'Đã lưu phương án'
                  : 'Bản nháp mới'}
            </span>
          </dd>
          <small>
            {saved ? 'Các thay đổi đã được lưu' : 'Lưu để giữ phương án này'}
          </small>
        </div>
        <div
          className="planner-stat"
          data-tone={confirmed ? 'confirmed' : 'warning'}
        >
          <dt>
            <CircleCheck size={16} aria-hidden="true" />
            Trạng thái xác nhận
          </dt>
          <dd>
            <span className="planner-state-chip">
              {confirmedCount
                ? `Đã tự xác nhận ${confirmedCount} lớp`
                : confirmed
                  ? 'Đã tự xác nhận'
                  : 'Chưa xác nhận đăng ký'}
            </span>
          </dd>
          <small>Tự ghi nhận trong MyUIT</small>
        </div>
      </dl>
      <div className="planner-utilities">
        <button
          className="button secondary-blue planner-code-tools"
          disabled={busy || source !== 'imported' || !imported}
          onClick={() => setToolsOpen(true)}
        >
          <Code2 size={17} aria-hidden="true" />
          Mã lớp & Script ĐKHP
        </button>
      </div>
      {toolsOpen && imported && source === 'imported' && (
        <CourseCodeTools
          key={imported.id}
          imported={imported}
          codes={codes}
          onClose={() => setToolsOpen(false)}
          onApply={(next) => {
            if (activePlan?.registeredCodes?.length || activePlan?.confirmed) {
              setPlanId(null);
              setTitle(`${title} (bản sao)`.slice(0, 120));
            }
            setCodes(next);
            setDirty(true);
            notify(
              `Đã áp dụng ${next.length} lớp vào bản nháp; chưa lưu phương án.`,
            );
          }}
        />
      )}
      {error && (
        <div role="alert" className="planner-error">
          {error}
        </div>
      )}
      <div
        className="planner-mobile-tabs"
        role="tablist"
        aria-label="Không gian lập kế hoạch"
      >
        <button
          role="tab"
          aria-selected={tab === 'selection'}
          aria-controls="planner-selection"
          onClick={() => setTab('selection')}
        >
          Chọn lớp ({codes.length})
        </button>
        <button
          role="tab"
          aria-selected={tab === 'calendar'}
          aria-controls="planner-calendar"
          onClick={() => setTab('calendar')}
        >
          Xem lịch{conflictIds.length ? ' · Trùng giờ' : ''}
        </button>
      </div>
      <div className="planner-workspace" data-tab={tab}>
        <section
          className="planner-selection"
          id="planner-selection"
          aria-label="Chọn môn và lớp học"
        >
          <div className="planner-selection-heading">
            <h2>Chọn môn & lớp học</h2>
            <p>Tìm lớp và ghép nhóm LT/TH theo tệp nguồn.</p>
          </div>
          <div className="planner-search">
            <label>
              <span className="sr-only">Tìm môn hoặc lớp</span>
              <Search size={17} />
              <input
                placeholder="Mã môn, tên môn, mã lớp, giảng viên…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <select
              aria-label="Lọc lớp"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="all">Tất cả hình thức</option>
              {source === 'imported' && (
                <>
                  <option value="LT">Lý thuyết</option>
                  <option value="HT1">Thực hành HT1</option>
                  <option value="HT2">Thực hành HT2</option>
                  <option value="needs_review">Cần kiểm tra</option>
                </>
              )}
            </select>
            <label className="planner-selected-filter">
              <input
                type="checkbox"
                checked={selectedOnly}
                onChange={(e) => setSelectedOnly(e.target.checked)}
              />
              Chỉ lớp đã chọn
            </label>
          </div>
          <div
            className="planner-course-list"
            role="region"
            aria-label="Danh sách môn học"
            tabIndex={0}
          >
            {!sections.length ? (
              <div className="planner-empty">
                <Upload size={26} />
                <h2>Nhập tệp để chọn lớp</h2>
                <p>Lớp dự kiến được giữ riêng với lịch cá nhân.</p>
                <button
                  className="button primary"
                  onClick={() => setImportOpen(true)}
                >
                  Nhập thời khóa biểu UIT
                </button>
              </div>
            ) : (
              <>
                <div className="planner-result-count">
                  {groups.length} môn phù hợp · tối đa {limit} lớp mỗi phương án
                </div>
                {groups.map((group) => {
                  const open =
                      expanded[group.code] ??
                      (selectedOnly || (!!search.trim() && groups.length <= 6)),
                    groupChosen = chosen.filter(
                      (s) => s.courseCode === group.code,
                    ),
                    count = groupChosen.length,
                    groupIssues =
                      sectionValidation?.issues.filter((issue) =>
                        groupChosen.some((s) => s.code === issue.code),
                      ) ?? [],
                    groupState =
                      !count || source !== 'imported'
                        ? null
                        : groupIssues.length
                          ? groupIssues.every(
                              (i) => i.kind === 'missing_practice',
                            )
                            ? 'Thiếu TH'
                            : groupIssues.every(
                                  (i) => i.kind === 'missing_theory',
                                )
                              ? 'Thiếu LT'
                              : 'Chưa đủ nhóm'
                          : 'Đủ nhóm';
                  return (
                    <section
                      className="planner-course"
                      key={group.code}
                      data-selected={count > 0}
                    >
                      <button
                        className="planner-course-heading"
                        aria-expanded={open}
                        onClick={() =>
                          setExpanded((current) => ({
                            ...current,
                            [group.code]: !open,
                          }))
                        }
                      >
                        <ChevronRight
                          size={15}
                          className={open ? 'rotated' : ''}
                        />
                        <span>
                          <strong>
                            {source === 'imported' ? `${group.code} · ` : ''}
                            {group.name}
                          </strong>
                          <small>
                            {group.sections.length} lựa chọn
                            {count ? ` · Đã chọn ${count}` : ''}
                          </small>
                        </span>
                        {groupState && (
                          <span
                            className="planner-group-state"
                            data-tone={groupIssues.length ? 'warning' : 'ready'}
                          >
                            {groupState}
                          </span>
                        )}
                        {count > 0 && <Check size={17} aria-hidden="true" />}
                      </button>
                      {open &&
                        group.sections.map((s, sectionIndex) => {
                          const lecture = chosen.find(
                            (t) =>
                              t.courseCode === s.courseCode &&
                              t.component === 'lecture',
                          );
                          const parent = s.parentClassCode;
                          const relatedIssues =
                            sectionValidation?.issues.filter(
                              (i) => i.code === s.code,
                            ) ?? [];
                          const checked = codes.includes(s.code),
                            conflicting =
                              checked &&
                              (catalogIndex.get(s.code) ?? []).some((o) =>
                                conflictIds.includes(o.id),
                              );
                          return (
                            <Fragment key={s.code}>
                              {source === 'imported' &&
                                parent &&
                                parent !==
                                  group.sections[sectionIndex - 1]
                                    ?.parentClassCode && (
                                  <h3 className="planner-parent-heading">
                                    Nhóm {parent}
                                  </h3>
                                )}
                              <article
                                className={`planner-section ${checked ? 'selected' : ''} ${conflicting ? 'has-conflict' : ''}`}
                                key={s.code}
                              >
                                <label className="planner-section-choice">
                                  <input
                                    type="checkbox"
                                    aria-label={`Chọn lớp ${source === 'imported' ? s.code : s.name}`}
                                    checked={checked}
                                    disabled={
                                      busy ||
                                      s.scheduleStatus === 'needs_review' ||
                                      (source === 'imported' &&
                                        (scheduleLoading || !!scheduleError))
                                    }
                                    onChange={() => changeSelection(s.code)}
                                  />
                                  <span>
                                    <strong>
                                      {source === 'imported' ? s.code : s.name}
                                      {source === 'imported' && (
                                        <span className="planner-section-credits">
                                          {' '}
                                          {s.credits.trim() &&
                                          Number.isFinite(
                                            Number(s.credits.replace(',', '.')),
                                          ) &&
                                          Number(s.credits.replace(',', '.')) >=
                                            0
                                            ? `(${s.credits.trim()} tín)`
                                            : '(chưa rõ tín chỉ)'}
                                        </span>
                                      )}
                                    </strong>
                                    <span className="planner-format">
                                      {s.component === 'lecture'
                                        ? 'LT'
                                        : s.component === 'practice'
                                          ? 'TH'
                                          : s.format === 'manual'
                                            ? 'Lớp cá nhân'
                                            : s.format || 'Chưa rõ hình thức'}
                                    </span>
                                    {s.component === 'practice' &&
                                      s.format &&
                                      s.format !== 'TH' && (
                                        <span className="planner-format">
                                          {s.format}
                                        </span>
                                      )}
                                    {checked && (
                                      <span className="planner-selected-label">
                                        Đã chọn
                                      </span>
                                    )}
                                    {conflicting && (
                                      <span className="planner-conflict-label">
                                        Trùng giờ
                                      </span>
                                    )}
                                  </span>
                                </label>
                                <div className="planner-section-info">
                                  {s.meetings.map((m, i) => (
                                    <span key={i}>
                                      {m.weekday >= 1 && m.weekday <= 7
                                        ? m.weekday === 7
                                          ? 'Chủ nhật · '
                                          : `Thứ ${m.weekday + 1} · `
                                        : ''}
                                      {m.start && m.end
                                        ? `${m.start}–${m.end}`
                                        : 'Chưa có giờ học'}
                                      {' · '}
                                      {m.location.trim() || 'Chưa có phòng'}
                                    </span>
                                  ))}
                                  {s.scheduleStatus === 'lecturer_arranged' && (
                                    <span>
                                      Chưa có lịch cố định · Giảng viên tự sắp
                                      xếp
                                    </span>
                                  )}
                                  {!s.meetings.length &&
                                    s.scheduleStatus !==
                                      'lecturer_arranged' && (
                                      <span>Chưa có lịch cố định</span>
                                    )}
                                  {s.meetings.length > 0 &&
                                    s.weekInterval > 1 && (
                                      <span className="planner-schedule-note">
                                        {s.weekInterval === 2
                                          ? 'Cách tuần'
                                          : `Mỗi ${s.weekInterval} tuần`}
                                        {
                                          ' · Xem ngày cụ thể trong thời khóa biểu'
                                        }
                                      </span>
                                    )}
                                  <span className="planner-section-lecturer">
                                    {s.lecturer.trim() || 'Chưa có giảng viên'}
                                  </span>
                                  {s.issues.map((issue) => (
                                    <span className="form-error" key={issue}>
                                      {issue}
                                    </span>
                                  ))}
                                </div>
                                {s.component === 'practice' && (
                                  <p className="planner-compatibility">
                                    {lecture
                                      ? parent === lecture.code &&
                                        lecture.courseCode === s.courseCode
                                        ? `Phù hợp với LT ${lecture.code}`
                                        : `Lớp thực hành ${s.code} không thuộc nhóm lý thuyết ${lecture.code}.`
                                      : `Cần chọn LT ${(parent ?? s.theoryCode) || 'được xác minh'}`}
                                  </p>
                                )}
                                {checked && s.practiceRequired && (
                                  <button
                                    className="text-link planner-practice-choice"
                                    onClick={() => {
                                      setSearch(s.courseCode);
                                      setFilter('all');
                                      setSelectedOnly(false);
                                      setExpanded((current) => ({
                                        ...current,
                                        [s.courseCode]: true,
                                      }));
                                    }}
                                  >
                                    Chọn thực hành nhóm {parent}
                                  </button>
                                )}
                                {checked &&
                                  relatedIssues.map((issue, i) => (
                                    <p
                                      className="planner-inline-validation"
                                      key={i}
                                    >
                                      {issue.message}
                                    </p>
                                  ))}
                              </article>
                            </Fragment>
                          );
                        })}
                    </section>
                  );
                })}
                {!groups.length && (
                  <p className="planner-empty">
                    Không tìm thấy lớp của môn này trong thời khóa biểu dự kiến
                    hiện tại. Hãy thử đổi từ khóa hoặc bộ lọc; lớp đã chọn vẫn
                    được giữ.
                  </p>
                )}
              </>
            )}
          </div>
        </section>
        <section
          className="planner-calendar"
          id="planner-calendar"
          aria-label="Lịch xem trước của phương án"
        >
          <div
            className="planner-preview-toolbar"
            role="region"
            aria-label="Lưu và xác nhận phương án"
          >
            <div className="planner-save-reminders">
              <p className="planner-save-reminder">
                <TriangleAlert size={19} aria-hidden="true" />
                <strong>
                  Nhớ lưu lại phương án để reload trang không bị mất
                </strong>
              </p>
              <p className="planner-confirm-reminder">
                <Info size={19} aria-hidden="true" />
                <strong>
                  Xác nhận các môn học đã đăng ký được có thể xuất hiện trong
                  thời khóa biểu
                </strong>
              </p>
              <p className="planner-persistence-note">
                Lựa chọn tạm được giữ trong bản nháp của phiên. Lưu phương án
                tạo bản lưu trên thiết bị. Bảng dưới chỉ xem trước; sau khi đăng
                ký ở UIT, hãy xác nhận lớp trong phương án đã lưu để thêm vào
                Lịch của tôi. MyUIT không đăng ký học phần thay bạn.
              </p>
            </div>
            <div className="planner-toolbar-actions">
              <button className="button secondary" disabled={busy} onClick={() => setComparisonOpen(true)}>So sánh phương án</button>
              <button
                className="button secondary"
                disabled={busy}
                onClick={() => setSavedOpen(true)}
              >
                <FolderOpen size={16} />
                Phương án đã lưu ({plans.length})
              </button>
              <button
                className="button primary"
                disabled={
                  busy || !codes.length || !title.trim() || (!dirty && !!planId)
                }
                onClick={() => void savePlan()}
              >
                <Save size={16} />
                {busy ? 'Đang lưu…' : 'Lưu phương án'}
              </button>
            </div>
          </div>
          <div className="planner-calendar-heading">
            <div>
              <h2>Thời khóa biểu học kỳ</h2>
              <p>Xem lịch các lớp đã chọn theo ngày trong học kỳ.</p>
            </div>
            <span className="planner-calendar-count">
              {codes.length} lớp đã chọn
            </span>
          </div>
          {scheduleLoading && source === 'imported' && (
            <p role="status">Đang tải các buổi học từ tệp…</p>
          )}
          {scheduleError && source === 'imported' && (
            <div role="alert" className="planner-error">
              {scheduleError}
              <button
                className="button secondary"
                onClick={() => setScheduleRetry((v) => v + 1)}
              >
                Tải lại lịch nguồn
              </button>
            </div>
          )}
          {!codes.length && (
            <p className="semester-empty-hint">
              Chọn lớp để xem lịch ngay. Chưa lưu và chưa thêm lớp vào lịch cá
              nhân.
            </p>
          )}
          <SemesterTimetable
            sections={chosen}
            events={events}
            conflictIds={conflictIds}
          />
          <div className="planner-feedback" aria-live="polite">
            {chosen.some((s) => s.scheduleStatus !== 'fixed') && (
              <p>Có lớp chưa có giờ · chưa kiểm tra trùng đầy đủ.</p>
            )}
            {imported?.localSource && (
              <p>
                Danh mục đã lưu trên thiết bị. Bấm Lưu phương án để giữ lựa chọn
                lớp. Xung đột ở đây được kiểm tra giữa các lớp đã chọn; xem Lịch
                của tôi để đối chiếu thêm với các hoạt động cá nhân.
              </p>
            )}
            {codes.length > 0 && previewLoading && !imported?.localSource ? (
              <p>Đang kiểm tra xung đột toàn học kỳ…</p>
            ) : previewError && previewErrorKey === selectionKey ? (
              <p className="form-error">
                {previewError}
                <button
                  className="text-link"
                  onClick={() => setPreviewRetry((v) => v + 1)}
                >
                  Thử kiểm tra lại
                </button>
              </p>
            ) : (
              currentPreview && (
                <p
                  className={
                    currentPreview.conflicts.length
                      ? 'planner-conflict-label'
                      : ''
                  }
                >
                  {currentPreview.conflicts.length
                    ? `Có ${currentPreview.conflicts.length} xung đột trong toàn kỳ`
                    : 'Không phát hiện trùng giờ ở các buổi đã có lịch.'}
                </p>
              )
            )}
            {!!sectionValidation?.issues.length && (
              <div className="planner-link-warning">
                <strong>Phương án chưa đủ điều kiện LT/TH</strong>
                {sectionValidation.issues.map((issue, i) => (
                  <p key={i}>{issue.message}</p>
                ))}
                <p>
                  Vẫn có thể lưu bản nháp; cần sửa trước khi xác nhận các nhóm
                  này.
                </p>
              </div>
            )}
            {currentPreview && currentPreview.conflicts.length > 0 && (
              <details>
                <summary>Xem các xung đột</summary>
                {currentPreview.conflicts.slice(0, 8).map((c, i) => (
                  <p key={i}>
                    {c.date} · {c.firstTitle ?? 'Lớp đã chọn'} /{' '}
                    {c.secondTitle ?? 'Lớp đã chọn'}
                  </p>
                ))}
              </details>
            )}
          </div>
        </section>
      </div>
      <div className="planner-bottom-bar">
        <span>Phương án dự kiến · MyUIT không đăng ký học phần thay bạn.</span>
        {activePlan && (
          <button
            className="button primary"
            disabled={busy || dirty}
            onClick={() => {
              setConfirmPlan(activePlan);
            }}
          >
            <CircleCheck size={17} aria-hidden="true" />
            Xác nhận lớp đã đăng ký
          </button>
        )}
      </div>
      {activePlan && (
        <section
          className="planner-confirmation-manager"
          aria-label="Quản lý xác nhận"
        >
          <header>
            <h2>Quản lý xác nhận</h2>
            <button
              className="button secondary"
              disabled={
                busy ||
                dirty ||
                !activePlan.confirmationSummary?.confirmedGroups
              }
              onClick={() =>
                setLifecycleTarget({ planId: activePlan.id, kind: 'reset' })
              }
            >
              Reset toàn bộ xác nhận
            </button>
          </header>
          <p>
            {activePlan.confirmationSummary?.confirmedGroups ?? 0} nhóm đang tự
            xác nhận · chỉ quản lý dữ liệu MyUIT, không hủy đăng ký trên hệ
            thống trường.
          </p>
          {!activePlan.confirmationSummary?.confirmedGroups && (
            <p>Chưa có nhóm đã xác nhận để hủy/reset.</p>
          )}
          {activePlan.confirmationSummary?.groups
            .filter((g) => g.active)
            .map((group) => (
              <div className="planner-confirmation-group" key={group.id}>
                <div>
                  <strong>{group.parentClassCode}</strong>
                  <p>
                    {group.codes.join(', ')} · {group.calendarSeries} lịch liên
                    kết
                  </p>
                  {!!group.missingSeries && (
                    <p className="form-error">
                      Thiếu {group.missingSeries} buổi so với nguồn. Hủy xác
                      nhận và xác nhận lại nếu muốn bổ sung lịch; các buổi đã
                      hủy bằng ngoại lệ vẫn giữ trạng thái hủy.
                    </p>
                  )}
                </div>
                <button
                  className="button secondary"
                  aria-label={`Hủy xác nhận nhóm lớp ${group.parentClassCode}`}
                  disabled={busy || dirty}
                  onClick={() =>
                    setLifecycleTarget({
                      planId: activePlan.id,
                      kind: 'group',
                      groupId: group.id,
                    })
                  }
                >
                  Hủy xác nhận nhóm lớp
                </button>
              </div>
            ))}
        </section>
      )}
      {lifecycleTarget && (
        <ConfirmationManagementDialog
          key={`${lifecycleTarget.planId}:${lifecycleTarget.kind}:${lifecycleTarget.groupId ?? ''}`}
          target={lifecycleTarget}
          onClose={() => setLifecycleTarget(null)}
          onComplete={async (result) => {
            setLifecycleTarget(null);
            if (result.planDeleted && planId === lifecycleTarget.planId) {
              setPlanId(null);
              setDirty(true);
            }
            try {
              const [fresh] = await Promise.all([
                api<SavedPlan[]>('/registration-plans'),
                reload(),
              ]);
              setPlans(fresh);
            } catch {
              setError(
                'Đã cập nhật xác nhận. Vui lòng tải lại phương án và lịch để xem trạng thái mới.',
              );
            }
          }}
        />
      )}
      {importOpen && (
        <UitImportDialog
          onClose={() => setImportOpen(false)}
          onParsed={(result) => {
            if (
              dirty &&
              !window.confirm(
                'Thay danh m\u1ee5c s\u1ebd thay b\u1ea3n nh\u00e1p ch\u01b0a l\u01b0u. Ti\u1ebfp t\u1ee5c?',
              )
            )
              return;
            catalogVersion.current++;
            setImported(result);
            setSource('imported');
            setCodes([]);
            setPlanId(null);
            setDirty(true);
            setReady(true);
            setScheduleLoading(false);
            setScheduleError('');
            setPreviewLoading(false);
            setPreviewError('');
            setError('');
            setSearch('');
            setFilter('all');
            setSelectedOnly(false);
            setExpanded({});
            setImportOpen(false);
          }}
        />
      )}
      {comparisonOpen && <PlanComparisonDialog onClose={() => setComparisonOpen(false)} />}
      <Modal
        pending={busy}
        open={savedOpen}
        onOpenChange={setSavedOpen}
        title="Phương án đã lưu"
        description="Lưu phương án chưa có nghĩa đã đăng ký học phần."
      >
        <div className="form-stack">
          {!plans.length && <p>Chưa có phương án đã lưu.</p>}
          {plans.map((p) => (
            <article className="planner-saved-row" key={p.id}>
              <div>
                <h3>{p.title}</h3>
                <p>
                  {p.sections.length} lớp ·{' '}
                  {p.source === 'imported'
                    ? `${p.registeredCodes?.length ?? 0} lớp tự xác nhận`
                    : p.confirmed
                      ? 'Đã tự xác nhận'
                      : 'Chưa xác nhận'}
                </p>
              </div>
              <button
                className="button secondary"
                disabled={busy}
                onClick={() => void openPlan(p)}
              >
                Mở phương án {p.title}
              </button>
              <button
                className="icon-button"
                aria-label={`Xóa phương án ${p.title}`}
                disabled={busy}
                onClick={() => {
                  setSavedOpen(false);
                  setLifecycleTarget({ planId: p.id, kind: 'delete' });
                }}
              >
                <X size={17} />
              </button>
            </article>
          ))}
        </div>
      </Modal>
      {confirmPlan?.source === 'imported' &&
        imported &&
        imported.id === confirmPlan.importId && (
          <RegistrationConfirmationDialog
            key={confirmPlan.id}
            plan={confirmPlan}
            catalog={imported.sections}
            busy={busy}
            error={error}
            onClose={() => setConfirmPlan(null)}
            hasConflicts={(selected) =>
              semesterConflictIds(
                catalog
                  .filter((o) => selected.includes(o.code))
                  .map((o) => ({
                    ...o,
                    title: o.code,
                    category: 'class' as const,
                  })),
              ).length > 0
            }
            onConfirm={(registered) =>
              void perform(async () => {
                await api(
                  `/registration-plans/${confirmPlan.id}/registered-sections`,
                  'POST',
                  { codes: registered, attested: true },
                );
                setPlans((current) =>
                  current.map((p) =>
                    p.id === confirmPlan.id
                      ? {
                          ...p,
                          registeredCodes: registered,
                          confirmed: registered.length === p.sections.length,
                          sections: p.sections.map((s) => ({
                            ...s,
                            registered: registered.includes(s.code!),
                          })),
                        }
                      : p,
                  ),
                );
                setConfirmPlan(null);
                notify(
                  'Đã ghi nhận lớp bạn tự xác nhận và cập nhật lịch cá nhân.',
                );
                try {
                  const [fresh] = await Promise.all([
                    api<SavedPlan[]>('/registration-plans'),
                    reload(),
                  ]);
                  setPlans(fresh);
                } catch {
                  setError(
                    'Đã ghi nhận. Vui lòng tải lại phương án và lịch cá nhân.',
                  );
                }
              })
            }
          />
        )}
      <Modal
        pending={busy}
        open={!!confirmPlan && confirmPlan.source !== 'imported'}
        onOpenChange={(open) => {
          if (!open) setConfirmPlan(null);
        }}
        title="Xác nhận lớp thực tế đã đăng ký"
        description="Chỉ thực hiện sau khi đăng ký trên hệ thống trường. Đây là xác nhận của bạn; MyUIT không xác minh với UIT."
      >
        {confirmPlan && (
          <div className="form-stack">
            <button
              className="button primary"
              disabled={
                busy ||
                (!confirmPlan.confirmed &&
                  confirmPlan.validation?.sectionValidation?.valid === false)
              }
              onClick={() =>
                void perform(async () => {
                  if (
                    confirmPlan.confirmed &&
                    confirmPlan.confirmationSummary?.confirmedGroups
                  ) {
                    setConfirmPlan(null);
                    setLifecycleTarget({
                      planId: confirmPlan.id,
                      kind: 'reset',
                    });
                    return;
                  }
                  await api(`/registration-plans/${confirmPlan.id}`, 'PATCH', {
                    confirmed: !confirmPlan.confirmed,
                  });
                  setPlans((current) =>
                    current.map((p) =>
                      p.id === confirmPlan.id
                        ? { ...p, confirmed: !p.confirmed }
                        : p,
                    ),
                  );
                  setConfirmPlan(null);
                  notify('Đã cập nhật xác nhận của bạn.');
                  try {
                    const [fresh] = await Promise.all([
                      api<SavedPlan[]>('/registration-plans'),
                      reload(),
                    ]);
                    setPlans(fresh);
                  } catch {
                    setError(
                      'Đã cập nhật. Vui lòng tải lại phương án và lịch.',
                    );
                  }
                })
              }
            >
              {confirmPlan.confirmed
                ? 'Bỏ xác nhận'
                : 'Tôi đã đăng ký chính thức'}
            </button>
            {confirmPlan.source !== 'imported' &&
              confirmPlan.validation?.sectionValidation?.issues.map(
                (issue, i) => (
                  <p className="planner-link-warning" key={i}>
                    {issue.message}
                  </p>
                ),
              )}
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
