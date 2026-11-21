'use client';
import { useApp } from '@/shell/app-shell/app-provider';
import { useUpdateBlocker } from '@/shell/pwa/use-update-blocker';
import { type LegacyAcademicRecord } from '@/domain/academic/legacy-records.ts';
import {
  catalogAttempt,
  searchAcademicCatalog,
  type AcademicCatalogCourse,
} from '@/domain/academic/manual-catalog.rules.ts';
import {
  calculatePlan,
  validatePlan,
  type PlanAttempt,
  type SemesterPlan,
} from '@/domain/academic/semester-plan.rules.ts';
import type { WorkspaceResponse } from '@/domain/academic/workspace.types.ts';
import {
  gradeField,
  type GradeField,
} from '@/features/academic-planner/academic-grade-presentation';
import { api } from '@/lib/api';
import { useEffect, useMemo, useRef, useState } from 'react';
export function useSemesterPlanner({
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
  const editing = useRef(false);
  useEffect(() => {
    editing.current =
      dirty ||
      pending ||
      draft !== null ||
      picker !== null ||
      repeatOpen ||
      legacyOpen;
  }, [dirty, pending, draft, picker, repeatOpen, legacyOpen]);
  function editAttempt(attempt: PlanAttempt) {
    setDraft({ ...attempt });
    setDraftGradeField(gradeField(attempt, currentSemester));
  }
  useEffect(() => {
    // Activity resumes effects. Never replace an in-memory draft on restore.
    if (editing.current) return;
    let active = true;
    api<WorkspaceResponse>('/users/me/workspace')
      .then((value) => {
        if (active && !editing.current) {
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

  return {
    dirty,
    pending,
    validation,
    save,
    legacyRecords,
    plan,
    setLegacyOpen,
    error,
    setRetry,
    setPicker,
    setQuery,
    setSelected,
    update,
    currentSemester,
    editAttempt,
    calculation,
    change,
    legacyOpen,
    picker,
    repeatOpen,
    query,
    catalogError,
    setCatalogRetry,
    catalog,
    matching,
    selected,
    creditChoices,
    setCreditChoices,
    validSelection,
    applySelected,
    setRepeatOpen,
    repeats,
    repeatType,
    setRepeatType,
    draft,
    setDraft,
    setError,
    draftGradeField,
    setDraftGradeField,
  };
}
export type SemesterPlannerState = ReturnType<typeof useSemesterPlanner>;
