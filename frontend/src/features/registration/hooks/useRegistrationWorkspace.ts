'use client';
import { useApp } from '@/shell/app-shell/app-provider';
import { useUpdateBlocker } from '@/shell/pwa/use-update-blocker';
import type { CalendarEvent } from '@/domain/calendar/calendar-event.types.ts';
import {
  Draft,
  manualSections,
} from '@/features/registration/model/plans-view.model';
import { api } from '@/lib/api';
import type { LifecycleTarget } from '@/domain/registration-plans/registration-lifecycle';
import {
  creditEstimate,
  groupCourses,
  replaceSelection,
  selectedSourceCredits,
  type PlannerImport,
  type PlannerOccurrence,
  type PlannerPreview,
  type SavedPlan,
} from '@/domain/registration-plans/registration-planner';
import { selectionValidation } from '@/domain/timetable/section-groups';
import { semesterConflictIds } from '@/domain/timetable/semester-timetable';
import type { LocalTimetableImport } from '@/domain/timetable/uit-import';
import { localImportPreview } from '@/domain/timetable/uit-import';
import { useEffect, useMemo, useRef, useState } from 'react';
import { loadRegistrationInitialState } from '../model/registration-initial-state';
export function useRegistrationWorkspace() {
  const { mode, user, today, notify, reload } = useApp();
  const [ready, setReady] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const [imported, setImported] = useState<PlannerImport | null>(null),
    [plans, setPlans] = useState<SavedPlan[]>([]),
    [calendar, setCalendar] = useState<CalendarEvent[]>([]);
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
    [manualPreview, setManualPreview] = useState<CalendarEvent[]>([]),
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
  const preservingDraft = useRef(false);
  useEffect(() => {
    preservingDraft.current =
      dirty || busy || importOpen || confirmPlan !== null;
  }, [dirty, busy, importOpen, confirmPlan]);
  useUpdateBlocker(
    busy || dirty || importOpen || scheduleLoading || previewLoading,
  );
  const confirmedCount = activePlan?.registeredCodes?.length ?? 0;
  const confirmed = confirmedCount > 0 || !!activePlan?.confirmed;
  const sourceId = source === 'imported' ? (imported?.id ?? '') : 'calendar',
    selectionKey = JSON.stringify([sourceId, [...codes].sort()]);
  async function fetchInitial() {
    return loadRegistrationInitialState(today, storageKey, activePlanKey);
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
    // Activity resumes effects; sessionStorage is only a fallback, not draft ownership.
    if (preservingDraft.current) return;
    let active = true;
    const version = catalogVersion.current;
    void fetchInitial()
      .then((result) => {
        if (
          active &&
          version === catalogVersion.current &&
          !preservingDraft.current
        )
          adoptInitial(result);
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
              occurrences: CalendarEvent[];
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
              occurrences: CalendarEvent[];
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
  const events: CalendarEvent[] =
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

  function acceptImport(result: LocalTimetableImport) {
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
  }
  return {
    acceptImport,
    mode,
    ready,
    error,
    fetchInitial,
    adoptInitial,
    setError,
    setReady,
    title,
    busy,
    activePlan,
    setPlanId,
    setTitle,
    setDirty,
    source,
    imported,
    importSummary,
    setImportOpen,
    dirty,
    setSource,
    setCodes,
    setSearch,
    setFilter,
    setSelectedOnly,
    setExpanded,
    codes,
    sourceCredits,
    credit,
    saved,
    planId,
    confirmed,
    confirmedCount,
    setToolsOpen,
    toolsOpen,
    notify,
    tab,
    setTab,
    conflictIds,
    search,
    filter,
    selectedOnly,
    sections,
    groups,
    limit,
    expanded,
    chosen,
    sectionValidation,
    catalogIndex,
    scheduleLoading,
    scheduleError,
    changeSelection,
    setComparisonOpen,
    setSavedOpen,
    plans,
    savePlan,
    setScheduleRetry,
    events,
    previewLoading,
    previewError,
    previewErrorKey,
    selectionKey,
    setPreviewRetry,
    currentPreview,
    setConfirmPlan,
    setLifecycleTarget,
    lifecycleTarget,
    reload,
    setPlans,
    importOpen,
    catalogVersion,
    setImported,
    setScheduleLoading,
    setScheduleError,
    setPreviewLoading,
    setPreviewError,
    comparisonOpen,
    savedOpen,
    openPlan,
    confirmPlan,
    catalog,
    perform,
  };
}
export type RegistrationWorkspaceState = ReturnType<
  typeof useRegistrationWorkspace
>;
