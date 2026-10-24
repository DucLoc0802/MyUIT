// Frontend-owned copy of verified legacy pure rules; backend originals are unchanged.
// Portable deterministic owner-specified simulation rules, not certification of current UIT policy.
import type {
  TeachingOrigin,
  TeachingSelection,
} from './teaching-plan.types.ts';
export interface PlanAttempt {
  // Optional editor selection; legacy records infer it from their stored grades.
  gradeMode?: 'actual' | 'expected';
  creditsUnknown?: boolean;
  teachingOrigin?: TeachingOrigin;
  id: string;
  courseCode: string;
  courseName: string;
  semester: number;
  credits: number;
  lectureCredits: number | null;
  practiceCredits: number | null;
  actual: number | null;
  expected: number | null;
  kind: 'numeric' | 'conditional';
  result: 'unknown' | 'passed' | 'failed';
  attemptType: 'initial' | 'retake' | 'improvement';
  // Original catalog identity survives personal code/name/credit edits.
  catalogCode: string | null;
  programId: string | null;
}
export interface SemesterPlan {
  teaching?: TeachingSelection;
  version: 1;
  semesterCount: number;
  target: number | null;
  attempts: PlanAttempt[];
}
export interface Preferences {
  calendarReminder: boolean;
  goalReminder: boolean;
  deadlineReminder: boolean;
  reducedMotion: boolean;
}
export const defaultPreferences = (): Preferences => ({
  calendarReminder: true,
  goalReminder: true,
  deadlineReminder: true,
  reducedMotion: false,
});
export const emptyPlan = (): SemesterPlan => ({
  version: 1,
  semesterCount: 8,
  target: null,
  attempts: [],
});
const object = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);
const decimal = (
  v: unknown,
  min: number,
  max: number,
  places: number,
): v is number =>
  typeof v === 'number' &&
  Number.isFinite(v) &&
  v >= min &&
  v <= max &&
  Math.abs(v * 10 ** places - Math.round(v * 10 ** places)) < 1e-8;
const text = (v: unknown, max: number): v is string =>
  typeof v === 'string' && v.trim().length > 0 && v.length <= max;
export function validatePlan(value: unknown): SemesterPlan {
  const fail = (): never => {
    throw new Error(
      'Kế hoạch không hợp lệ. Điểm từ 0–10, tối đa một chữ số thập phân; tín chỉ từ 0,01–100.',
    );
  };
  if (
    !object(value) ||
    value.version !== 1 ||
    !Number.isInteger(value.semesterCount) ||
    Number(value.semesterCount) < 2 ||
    Number(value.semesterCount) > 40 ||
    !(value.target === null || decimal(value.target, 0, 10, 2)) ||
    !Array.isArray(value.attempts) ||
    value.attempts.length > 1000
  )
    fail();
  const plan = value as unknown as SemesterPlan;
  if (plan.teaching !== undefined) {
    const t = plan.teaching;
    if (
      !object(t) ||
      !text(t.programId, 80) ||
      typeof t.specializationId !== 'string' ||
      t.specializationId.length > 80 ||
      !text(t.version, 80) ||
      !object(t.choices) ||
      Object.keys(t.choices).length > 300 ||
      Object.entries(t.choices).some(
        ([key, ids]) =>
          !text(key, 160) ||
          ['__proto__', 'constructor', 'prototype'].includes(key) ||
          !Array.isArray(ids) ||
          ids.length > 30 ||
          ids.some((id) => !text(id, 80)),
      )
    )
      fail();
  }
  const ids = new Set<string>();
  for (const a of plan.attempts) {
    if (
      !object(a) ||
      (a.gradeMode !== undefined &&
        !['actual', 'expected'].includes(a.gradeMode)) ||
      !text(a.id, 80) ||
      ids.has(a.id) ||
      !(
        typeof a.courseCode === 'string' &&
        a.courseCode.length <= 40 &&
        (a.courseCode.trim().length > 0 || a.catalogCode === null)
      ) ||
      !text(a.courseName, 200) ||
      !Number.isInteger(a.semester) ||
      a.semester < 1 ||
      a.semester > plan.semesterCount ||
      !decimal(
        a.credits,
        a.kind === 'conditional' || a.creditsUnknown === true ? 0 : 0.01,
        100,
        2,
      ) ||
      !['numeric', 'conditional'].includes(a.kind) ||
      !['unknown', 'passed', 'failed'].includes(a.result) ||
      !['initial', 'retake', 'improvement'].includes(a.attemptType)
    )
      fail();
    if (
      a.creditsUnknown !== undefined &&
      (typeof a.creditsUnknown !== 'boolean' ||
        (a.creditsUnknown &&
          (a.credits !== 0 ||
            a.lectureCredits !== null ||
            a.practiceCredits !== null ||
            a.kind !== 'numeric')))
    )
      fail();
    if (a.teachingOrigin !== undefined) {
      const o = a.teachingOrigin;
      if (
        !object(o) ||
        !text(o.entryId, 160) ||
        !text(o.version, 80) ||
        !text(o.sourceId, 300) ||
        !Number.isInteger(o.semester) ||
        o.semester < 1 ||
        o.semester > 40 ||
        !text(o.code, 40) ||
        !text(o.label, 300) ||
        !(o.credits === null || decimal(o.credits, 0, 100, 2)) ||
        typeof o.special !== 'boolean' ||
        (o.special && a.kind !== 'conditional')
      )
        fail();
    }
    if (
      !(a.catalogCode === null || text(a.catalogCode, 40)) ||
      !(a.programId === null || text(a.programId, 80))
    )
      fail();
    if (
      ![a.actual, a.expected].every((v) => v === null || decimal(v, 0, 10, 1))
    )
      fail();
    if (a.kind === 'conditional' && (a.actual !== null || a.expected !== null))
      fail();
    if (a.kind === 'numeric' && a.result !== 'unknown') fail();
    if ((a.lectureCredits === null) !== (a.practiceCredits === null)) fail();
    if (
      a.lectureCredits !== null &&
      a.practiceCredits !== null &&
      (!decimal(a.lectureCredits, 0, 100, 2) ||
        !decimal(a.practiceCredits, 0, 100, 2) ||
        Math.round((a.lectureCredits + a.practiceCredits) * 100) !==
          Math.round(a.credits * 100))
    )
      fail();
    ids.add(a.id);
  }
  // Explicit projection rejects extra client metadata and keeps JSON portable.
  return {
    ...(plan.teaching ? { teaching: structuredClone(plan.teaching) } : {}),
    version: 1,
    semesterCount: plan.semesterCount,
    target: plan.target,
    attempts: plan.attempts.map((a) => ({
      ...(a.gradeMode !== undefined ? { gradeMode: a.gradeMode } : {}),
      ...(a.creditsUnknown !== undefined
        ? { creditsUnknown: a.creditsUnknown }
        : {}),
      ...(a.teachingOrigin
        ? { teachingOrigin: structuredClone(a.teachingOrigin) }
        : {}),
      id: a.id,
      courseCode: a.courseCode.trim().toUpperCase(),
      courseName: a.courseName.trim(),
      semester: a.semester,
      credits: a.credits,
      lectureCredits: a.lectureCredits,
      practiceCredits: a.practiceCredits,
      actual: a.actual,
      expected: a.expected,
      kind: a.kind,
      result: a.result,
      attemptType: a.attemptType,
      catalogCode: a.catalogCode,
      programId: a.programId,
    })),
  };
}
export function validatePreferences(value: unknown): Preferences {
  if (
    !object(value) ||
    Object.keys(value).length !== 4 ||
    !Object.keys(defaultPreferences()).every(
      (k) => typeof value[k] === 'boolean',
    )
  )
    throw new Error('Tùy chọn không hợp lệ.');
  return {
    calendarReminder: value.calendarReminder as boolean,
    goalReminder: value.goalReminder as boolean,
    deadlineReminder: value.deadlineReminder as boolean,
    reducedMotion: value.reducedMotion as boolean,
  };
}
const identity = (a: PlanAttempt) =>
  (a.catalogCode ?? a.courseCode).trim().toUpperCase() || `personal:${a.id}`;
const credits = (a: PlanAttempt) => BigInt(Math.round(a.credits * 100));
const grade = (a: PlanAttempt, projected: boolean) =>
  a.actual ?? (projected ? a.expected : null);
function rounded(numerator: bigint, denominator: bigint) {
  if (!denominator) return null;
  return (
    Number((numerator * 100n * 2n + denominator) / (denominator * 2n)) / 100
  );
}
function average(rows: { attempt: PlanAttempt; grade: number }[]) {
  return rounded(
    rows.reduce(
      (sum, r) => sum + BigInt(Math.round(r.grade * 10)) * credits(r.attempt),
      0n,
    ),
    rows.reduce((sum, r) => sum + credits(r.attempt) * 10n, 0n),
  );
}
function summary(attempts: PlanAttempt[], projected: boolean) {
  const rows = attempts
    .filter(
      (a) =>
        a.kind === 'numeric' &&
        !a.creditsUnknown &&
        grade(a, projected) !== null,
    )
    .map((attempt) => ({ attempt, grade: grade(attempt, projected)! }));
  const best = new Map<string, (typeof rows)[number]>();
  const signatures = new Map<string, string>();
  let conflict = false;
  for (const a of attempts) {
    if (a.creditsUnknown) continue;
    const key = identity(a),
      signature = `${a.kind}:${a.credits}`;
    if (signatures.has(key) && signatures.get(key) !== signature)
      conflict = true;
    signatures.set(key, signature);
  }
  for (const row of rows) {
    const key = identity(row.attempt);
    if (!best.has(key) || best.get(key)!.grade < row.grade) best.set(key, row);
  }
  const passed = [...best.values()].filter((r) => r.grade >= 5);
  return {
    semesterAverage: average(rows),
    generalAverage: conflict ? null : average([...best.values()]),
    cumulativeAverage: conflict ? null : average(passed),
    earnedCredits: conflict
      ? null
      : Number(passed.reduce((s, r) => s + credits(r.attempt), 0n)) / 100,
    conflict,
  };
}
export function calculatePlan(plan: SemesterPlan) {
  const actual = summary(plan.attempts, false),
    projected = summary(plan.attempts, true);
  const terms = Array.from({ length: plan.semesterCount }, (_, i) => {
    const rows = plan.attempts.filter((a) => a.semester === i + 1),
      history = plan.attempts.filter((a) => a.semester <= i + 1);
    return {
      semester: i + 1,
      actual: summary(rows, false).semesterAverage,
      projected: summary(rows, true).semesterAverage,
      cumulative: summary(history, false).cumulativeAverage,
      projectedCumulative: summary(history, true).cumulativeAverage,
    };
  });
  const unresolved = plan.attempts.filter(
    (a) => a.kind === 'numeric' && a.actual === null,
  );
  const numeric = plan.attempts.filter((a) => a.kind === 'numeric');
  const unknownCredits = numeric.some((a) => a.creditsUnknown);
  const unique = new Set(numeric.map(identity)).size === numeric.length;
  const fixed = numeric.filter((a) => a.actual !== null && a.actual >= 5);
  // Required-average bound assumes every remaining unique course is passed. Retakes/credit conflicts need a richer solver.
  let requiredAverage: number | null = null;
  if (
    plan.target !== null &&
    !unknownCredits &&
    unique &&
    !projected.conflict &&
    unresolved.length
  ) {
    const remaining = unresolved.reduce((s, a) => s + credits(a), 0n);
    const fixedCredits = fixed.reduce((s, a) => s + credits(a), 0n);
    const points = fixed.reduce(
      (s, a) => s + BigInt(Math.round(a.actual! * 10)) * credits(a) * 10n,
      0n,
    );
    const need =
      BigInt(Math.round(plan.target * 100)) * (fixedCredits + remaining) -
      points;
    requiredAverage = Math.max(
      5,
      Number(need > 0n ? (need + remaining - 1n) / remaining : 0n) / 100,
    );
  }
  const incomplete =
    unknownCredits || unresolved.some((a) => a.expected === null);
  return {
    actual,
    projected,
    terms,
    incomplete,
    requiredAverage,
    targetReached:
      plan.target === null || projected.cumulativeAverage === null || incomplete
        ? null
        : projected.cumulativeAverage >= plan.target,
  };
}
