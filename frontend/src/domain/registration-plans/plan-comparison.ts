import { DateTime } from 'luxon';
import type {
  LocalEvent,
  LocalRegistrationPlan,
  LocalTimetableImport,
} from '../../local-db/types.ts';
import type {
  PlannerSection,
  PlannerOccurrence,
} from './registration-planner.ts';
import { localImportPreview } from '../timetable/uit-import.ts';
import { selectionValidation } from '../timetable/section-groups.ts';
import { expandLocalCalendar } from '../calendar/local-calendar.ts';
import { minutes } from '../common/clock.ts';

export type ComparisonPreference = 'days' | 'later' | 'balanced';
export const COMPARISON_CRITERIA = [
  { key: 'courses', label: 'Số môn', better: 'lower' },
  { key: 'credits', label: 'Tổng tín chỉ', better: 'lower' },
  { key: 'days', label: 'Số ngày học/tuần', better: 'lower' },
  { key: 'twoCourseDays', label: 'Số ngày học đúng 2 môn', better: 'higher' },
  { key: 'difficulty', label: 'Độ khó', better: 'lower' },
  { key: 'comfort', label: 'Độ thoải mái', better: 'higher' },
] as const;
export const RED_PENALTIES = [0, 0.5, 1.5, 3, 3.5, 4, 5] as const;
export type CriterionKey = (typeof COMPARISON_CRITERIA)[number]['key'];
export type ComparisonState = 'better' | 'worse' | 'equal' | 'unknown';
export interface CourseContribution {
  courseCode: string;
  credits: number | null;
  weight: number | null;
  source: 'selected' | 'catalog' | 'course_catalog' | 'missing' | 'conflict';
  note: string;
}
export interface ComparisonCreditReference {
  code: string;
  credits: number | null;
  creditValues?: number[];
}
export interface WeekBreakdown {
  morningCourses: number;
  morningPenalty: number;
  daily: {
    date: string;
    courses: number;
    firstStart: string;
    penalty: number;
  }[];
  dailyPenalty: number;
  sixDayPenalty: number;
}
export interface PlanMetrics {
  plan: LocalRegistrationPlan;
  sections: PlannerSection[];
  occurrences: PlannerOccurrence[];
  conflicts: { first: string; second: string }[];
  issues: string[];
  missing: number;
  scheduleIssues: { code: string; reason: string }[];
  pairingKnown: boolean;
  hardInvalid: boolean;
  term: string | null;
  period: string;
  courseDetails: CourseContribution[];
  knownCredits: number;
  rawDifficulty: number;
  courses: number | null;
  credits: number | null;
  difficulty: number | null;
  week: string;
  days: number | null;
  twoCourseDays: number | null;
  comfort: number | null;
  starts0730: number | null;
  averageFirstStart: number | null;
  breakdown: WeekBreakdown;
}
export function difficultyWeight(credits: number | null): number | null {
  return credits === 2 ? 1 : credits === 3 ? 1.75 : credits === 4 ? 2 : null;
}
export function morningPenalty(count: number): number {
  return count <= 1
    ? 0
    : count === 2
      ? 1
      : count === 3
        ? 2
        : count === 4
          ? 2.5
          : count === 5
            ? 3
            : 4;
}
export function dailyPenalty(count: number): number {
  return count < 2 ? 0 : count === 2 ? 1 : count === 3 ? 1.5 : 2;
}
export function comfortScore(
  morning: number,
  daily: number,
  sixDay: number,
): number {
  return Math.max(0, Math.min(10, 10 - morning - daily - sixDay));
}
export function finalScore(redCount: number): number {
  if (!Number.isInteger(redCount) || redCount < 0 || redCount > 6)
    throw new Error('Số chỉ số đỏ phải từ 0 đến 6.');
  return 10 - RED_PENALTIES[redCount]!;
}
const courseKey = (section: PlannerSection) =>
  section.courseCode.trim().toUpperCase();
function creditNumber(value: string): number | null {
  const raw = value.trim().replace(',', '.');
  if (!/^\d+(?:\.\d+)?$/.test(raw)) return null;
  const number = Number(raw);
  return Number.isFinite(number) ? number : null;
}
/** A unique source value is counted once per course, including LT/TH. Conflicting
 * values stay unknown; no unverified rule is invented to add component credits. */
export function courseContributions(
  sections: PlannerSection[],
  catalog: PlannerSection[] = sections,
  references: ComparisonCreditReference[] = [],
): CourseContribution[] {
  return [...new Set(sections.map(courseKey))].map((courseCode) => {
    const selected = sections.filter((s) => courseKey(s) === courseCode);
    const values = (rows: PlannerSection[]) => [
      ...new Set(
        rows
          .map((s) => creditNumber(s.credits))
          .filter((v): v is number => v !== null),
      ),
    ];
    const own = values(selected),
      fallback = values(catalog.filter((s) => courseKey(s) === courseCode));
    const candidates = own.length ? own : fallback;
    const reference = references.find(
      (c) => c.code.trim().toUpperCase() === courseCode,
    );
    const referenceValues = [
      ...new Set(
        reference?.creditValues ??
          (reference?.credits === null || reference?.credits === undefined
            ? []
            : [reference.credits]),
      ),
    ].filter((v) => Number.isFinite(v) && v >= 0);
    const fromReference =
      candidates.length !== 1 && referenceValues.length === 1;
    const credits =
      candidates.length === 1
        ? candidates[0]!
        : fromReference
          ? referenceValues[0]!
          : null;
    return {
      courseCode,
      credits,
      weight: difficultyWeight(credits),
      source: fromReference
        ? 'course_catalog'
        : candidates.length > 1
          ? 'conflict'
          : credits === null
            ? 'missing'
            : own.length
              ? 'selected'
              : 'catalog',
      note: fromReference
        ? `Tra danh mục môn học: ${credits} tín chỉ (ước tính).${candidates.length > 1 ? ` Các dòng lớp có giá trị ${candidates.join(' / ')}.` : ''}`
        : candidates.length > 1
          ? `Các dòng lớp có tín chỉ khác nhau (${candidates.join(' / ')}); chưa có giá trị duy nhất trong danh mục môn học.`
          : credits === null
            ? 'Chưa có tín chỉ trong các dòng lớp và danh mục môn học.'
            : own.length
              ? 'Dùng giá trị tín chỉ của lớp đã chọn, tính một lần mỗi môn.'
              : 'Tham khảo lớp khác cùng môn trong tệp nguồn.',
    };
  });
}
export function comparisonWeek(value: string): string {
  const date = DateTime.fromISO(value, { zone: 'UTC' });
  return date.isValid ? date.startOf('week').toISODate()! : '';
}
function fixedScheduleValid(section: PlannerSection): boolean {
  const start = DateTime.fromISO(section.startDate, { zone: 'UTC' }),
    end = DateTime.fromISO(section.endDate, { zone: 'UTC' });
  return (
    section.scheduleStatus === 'fixed' &&
    start.isValid &&
    end.isValid &&
    end >= start &&
    end.diff(start, 'days').days <= 366 &&
    Number.isInteger(section.weekInterval) &&
    section.weekInterval > 0 &&
    section.meetings.length > 0 &&
    section.meetings.every(
      (m) =>
        Number.isInteger(m.weekday) &&
        m.weekday >= 1 &&
        m.weekday <= 7 &&
        /^([01]\d|2[0-3]):[0-5]\d$/.test(m.start) &&
        /^([01]\d|2[0-3]):[0-5]\d$/.test(m.end) &&
        m.start < m.end,
    )
  );
}
export function measurePlan(
  plan: LocalRegistrationPlan,
  imports: LocalTimetableImport[],
  rawEvents: LocalEvent[] = [],
  references: ComparisonCreditReference[] = [],
): PlanMetrics {
  let sections: PlannerSection[] = [],
    occurrences: PlannerOccurrence[] = [],
    conflicts: PlanMetrics['conflicts'] = [];
  let missing = 0,
    hardInvalid = false,
    term: string | null = null,
    mixedTerms = false,
    identityKnown = true;
  const issues: string[] = [],
    codes = [...new Set(plan.selectedCodes)];
  const scheduleIssues: PlanMetrics['scheduleIssues'] = [];
  let catalog: PlannerSection[] = [];
  if (plan.importId) {
    catalog =
      imports.find((i) => i.id === plan.importId && i.kind !== 'ics')
        ?.sections ?? [];
    sections = catalog.filter((s) => codes.includes(s.code));
    const validation = selectionValidation(catalog, codes);
    issues.push(...validation.issues.map((i) => i.message));
    hardInvalid = !validation.valid;
    missing = codes.filter(
      (code) => !sections.some((s) => s.code === code),
    ).length;
    const fixed = sections.filter(fixedScheduleValid);
    missing += sections.length - fixed.length;
    for (const code of codes.filter(
      (code) => !sections.some((s) => s.code === code),
    ))
      scheduleIssues.push({
        code,
        reason: 'Không còn tham chiếu lớp trong nguồn đã lưu.',
      });
    for (const section of sections.filter((s) => !fixed.includes(s))) {
      const reason =
        section.scheduleStatus !== 'fixed'
          ? `Chưa có lịch cố định (${section.format || section.scheduleStatus}).`
          : !section.startDate || !section.endDate
            ? 'Thiếu ngày bắt đầu hoặc kết thúc.'
            : !section.meetings.length
              ? 'Chưa có thứ hoặc giờ học.'
              : 'Ngày, giờ hoặc khoảng lặp chưa đủ hợp lệ để tính.';
      scheduleIssues.push({ code: section.code, reason });
    }
    const terms = [
      ...new Set(
        sections.map((s) =>
          s.academicYear && s.semester ? `${s.academicYear}:${s.semester}` : '',
        ),
      ),
    ];
    term = terms.length === 1 && terms[0] ? terms[0] : null;
    mixedTerms = terms.filter(Boolean).length > 1;
    if (mixedTerms)
      issues.push(
        'Các lớp nguồn thuộc nhiều học kỳ; không tự xem là cùng kỳ đăng ký.',
      );
    try {
      const preview = localImportPreview(
        { id: plan.importId, sections: fixed, selectedCodes: [], fileName: '' },
        codes,
      );
      occurrences = preview.occurrences;
      conflicts = preview.conflicts;
    } catch (error) {
      missing++;
      issues.push(
        error instanceof Error ? error.message : 'Không thể tính lịch.',
      );
    }
  } else {
    issues.push('Lớp nhập tay chưa có dữ liệu xác minh tín chỉ và ghép LT/TH.');
    for (const code of codes) {
      const event = rawEvents.find((e) => e.id === code);
      if (!event) {
        missing++;
        continue;
      }
      const course = event.importedClass?.courseCode || event.course;
      if (!course) identityKnown = false;
      const to = event.recurrenceEnd ?? event.endDate ?? event.date;
      sections.push({
        code,
        courseCode: course || `unknown:${code}`,
        name: event.title,
        format: 'manual',
        theoryCode: '',
        lecturer: '',
        credits: '',
        semester: '',
        academicYear: '',
        startDate: event.date,
        endDate: to,
        weekInterval: 1,
        scheduleStatus: 'fixed',
        meetings: [],
        issues: [],
      });
      try {
        const expanded = expandLocalCalendar([event], event.date, to);
        if (expanded.warnings.length) {
          missing++;
          issues.push(...expanded.warnings);
        }
        occurrences.push(
          ...expanded.items.map((o) => ({
            id: o.id,
            code,
            date: o.date,
            start: o.start,
            end: o.end,
            location: o.location,
          })),
        );
      } catch {
        missing++;
      }
    }
    const sorted = occurrences.toSorted((a, b) =>
      `${a.date}${a.start}`.localeCompare(`${b.date}${b.start}`),
    );
    for (let i = 0; i < sorted.length; i++)
      for (
        let j = i + 1;
        j < sorted.length && sorted[j]!.date === sorted[i]!.date;
        j++
      )
        if (
          sorted[i]!.start < sorted[j]!.end &&
          sorted[j]!.start < sorted[i]!.end
        )
          conflicts.push({ first: sorted[i]!.id, second: sorted[j]!.id });
    hardInvalid = missing > 0;
    catalog = sections;
  }
  issues.push(
    ...scheduleIssues.map((issue) => `${issue.code}: ${issue.reason}`),
  );
  if (missing)
    issues.push(
      `${missing} lớp hoặc điều kiện chưa đủ lịch; không coi thời gian chưa rõ là thời gian rảnh.`,
    );
  if (sections.some((s) => !courseKey(s))) identityKnown = false;
  const unknownCodes = codes.filter(
    (code) => !sections.some((s) => s.code === code),
  );
  const details = courseContributions(sections, catalog, references),
    dates = occurrences.map((o) => o.date).sort();
  const courses = identityKnown && !unknownCodes.length ? details.length : null;
  const credits =
    courses !== null && details.every((c) => c.credits !== null)
      ? details.reduce((sum, c) => sum + c.credits!, 0)
      : null;
  const rawDifficulty = details.reduce((sum, c) => sum + (c.weight ?? 0), 0);
  const metrics: PlanMetrics = {
    plan,
    sections,
    occurrences,
    conflicts,
    issues: [...new Set(issues)],
    missing,
    scheduleIssues,
    pairingKnown: !!plan.importId,
    hardInvalid: hardInvalid || !!conflicts.length,
    term: mixedTerms
      ? null
      : (term ?? (plan.year && plan.term ? `${plan.year}:${plan.term}` : null)),
    period: dates.length
      ? `${dates[0]} – ${dates.at(-1)}`
      : 'Chưa có ngày học đáng tin cậy',
    courseDetails: details,
    knownCredits: details.reduce((sum, c) => sum + (c.credits ?? 0), 0),
    rawDifficulty,
    courses,
    credits,
    difficulty:
      courses !== null && details.every((c) => c.weight !== null)
        ? Math.min(10, rawDifficulty)
        : null,
    week: '',
    days: null,
    twoCourseDays: null,
    comfort: null,
    starts0730: null,
    averageFirstStart: null,
    breakdown: {
      morningCourses: 0,
      morningPenalty: 0,
      daily: [],
      dailyPenalty: 0,
      sixDayPenalty: 0,
    },
  };
  return evaluatePlanWeek(metrics, dates[0] ?? '');
}
/** One explicit common Monday–Sunday week; actual occurrences retain HT1 parity. */
export function evaluatePlanWeek(
  metrics: PlanMetrics,
  value: string,
): PlanMetrics {
  const week = comparisonWeek(value),
    end = week
      ? DateTime.fromISO(week, { zone: 'UTC' }).plus({ days: 6 }).toISODate()!
      : '';
  const byDate = new Map<
      string,
      { courses: Set<string>; firstStart: string }
    >(),
    morning = new Set<string>();
  for (const occurrence of metrics.occurrences.filter(
    (o) => week && o.date >= week && o.date <= end,
  )) {
    const section = metrics.sections.find((s) => s.code === occurrence.code),
      course = section ? courseKey(section) : occurrence.code;
    const day = byDate.get(occurrence.date) ?? {
      courses: new Set<string>(),
      firstStart: occurrence.start,
    };
    day.courses.add(course);
    if (occurrence.start < day.firstStart) day.firstStart = occurrence.start;
    byDate.set(occurrence.date, day);
    if (occurrence.start < '12:00') morning.add(course);
  }
  const daily = [...byDate]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, day]) => ({
      date,
      courses: day.courses.size,
      firstStart: day.firstStart,
      penalty: dailyPenalty(day.courses.size),
    }));
  const sixDays = [1, 2, 3, 4, 5, 6].every((weekday) =>
    daily.some(
      (day) => DateTime.fromISO(day.date, { zone: 'UTC' }).weekday === weekday,
    ),
  );
  const breakdown: WeekBreakdown = {
    morningCourses: morning.size,
    morningPenalty: morningPenalty(morning.size),
    daily,
    dailyPenalty: daily.reduce((sum, day) => sum + day.penalty, 0),
    sixDayPenalty: sixDays ? 1 : 0,
  };
  const complete = metrics.missing === 0 && !!week;
  return {
    ...metrics,
    week,
    breakdown,
    days: complete ? daily.length : null,
    twoCourseDays: complete
      ? daily.filter((d) => d.courses === 2).length
      : null,
    comfort: complete
      ? comfortScore(
          breakdown.morningPenalty,
          breakdown.dailyPenalty,
          breakdown.sixDayPenalty,
        )
      : null,
    starts0730: complete
      ? daily.filter((d) => d.firstStart === '07:30').length
      : null,
    averageFirstStart:
      complete && daily.length
        ? daily.reduce((sum, d) => sum + minutes(d.firstStart), 0) /
          daily.length
        : null,
  };
}
export function compareValue(
  a: number | null,
  b: number | null,
  better: 'lower' | 'higher',
): [ComparisonState, ComparisonState] {
  if (a === null || b === null || !Number.isFinite(a) || !Number.isFinite(b))
    return ['unknown', 'unknown'];
  if (a === b) return ['equal', 'equal'];
  return (better === 'lower' ? a < b : a > b)
    ? ['better', 'worse']
    : ['worse', 'better'];
}
export function comparePlans(a: PlanMetrics, b: PlanMetrics) {
  const rows = COMPARISON_CRITERIA.map((criterion) => ({
    ...criterion,
    values: [a[criterion.key], b[criterion.key]] as const,
    states:
      ['days', 'twoCourseDays', 'comfort'].includes(criterion.key) &&
      (!a.week || a.week !== b.week)
        ? (['unknown', 'unknown'] as [ComparisonState, ComparisonState])
        : compareValue(a[criterion.key], b[criterion.key], criterion.better),
  }));
  const complete =
    rows.every((row) => row.states[0] !== 'unknown') &&
    (a.courses ?? 0) > 0 &&
    (b.courses ?? 0) > 0;
  const redCounts = [0, 1].map(
    (index) => rows.filter((row) => row.states[index] === 'worse').length,
  ) as [number, number];
  const scores = redCounts.map((count) =>
    complete ? finalScore(count) : null,
  ) as [number | null, number | null];
  const scoredWinner =
    complete && scores[0] !== scores[1]
      ? scores[0]! > scores[1]!
        ? 'A'
        : 'B'
      : null;
  const loadWarnings: string[] = [];
  if (
    a.courses !== null &&
    b.courses !== null &&
    Math.abs(a.courses - b.courses) >= 2
  )
    loadWarnings.push(
      `Chênh lệch ${Math.abs(a.courses - b.courses)} môn (${a.courses}/${b.courses}); hai phương án không phải tải học tương đương.`,
    );
  if (
    a.credits !== null &&
    b.credits !== null &&
    Math.abs(a.credits - b.credits) >= 4
  )
    loadWarnings.push(
      `Chênh lệch ${Math.abs(a.credits - b.credits)} tín chỉ nguồn (${a.credits}/${b.credits}); cần đối chiếu mục tiêu đăng ký.`,
    );
  return { rows, complete, redCounts, scores, scoredWinner, loadWarnings };
}
export function recommendPlans(
  a: PlanMetrics,
  b: PlanMetrics,
  preference: ComparisonPreference,
  comparison = comparePlans(a, b),
): { winner: 'A' | 'B' | null; text: string } {
  const none = (text: string) => ({ winner: null, text });
  if (!a.term || !b.term || a.term !== b.term)
    return none(
      'Chưa đủ dữ liệu để khuyến nghị đáng tin cậy: học kỳ chưa rõ hoặc không tương thích.',
    );
  if (a.missing || b.missing)
    return none(
      'Chưa đủ dữ liệu để khuyến nghị: còn lịch chưa rõ, chưa kiểm tra đủ xung đột.',
    );
  if (a.hardInvalid && b.hardInvalid)
    return none(
      'Cả hai phương án có xung đột hoặc ghép LT/TH không hợp lệ; cần xử lý trước khi chọn.',
    );
  if (a.plan.importId !== b.plan.importId)
    return none(
      'Hai phương án dùng nguồn khác nhau; hãy đối chiếu phiên bản lịch trước khi khuyến nghị.',
    );
  if (comparison.loadWarnings.length)
    return none(
      'Chưa khuyến nghị phương án thay thế: tải học chênh lệch đáng kể. Điểm bên trên chỉ phản ánh sáu chỉ số, không chứng minh hai lựa chọn tương đương.',
    );
  if (!comparison.complete || !a.pairingKnown || !b.pairingKnown)
    return none(
      'Chưa đủ dữ liệu để chấm điểm và khuyến nghị đầy đủ. Xem tín chỉ, trọng số độ khó và kiểm tra lớp còn thiếu.',
    );
  if (a.week !== b.week || !a.days || !b.days)
    return none(
      'Cần một tuần đánh giá chung có buổi học ở cả hai phương án trước khi khuyến nghị.',
    );
  if (a.hardInvalid || b.hardInvalid) {
    const winner = a.hardInvalid ? 'B' : 'A';
    return {
      winner,
      text: `Phương án ${winner} phù hợp hơn về tính hợp lệ theo nguồn: phương án còn lại có xung đột hoặc liên kết LT/TH không hợp lệ. Điểm cao không thay thế kiểm tra này.`,
    };
  }
  const ranks =
    preference === 'days'
      ? [
          [-a.days, comparison.scores[0]!, a.comfort!],
          [-b.days, comparison.scores[1]!, b.comfort!],
        ]
      : preference === 'later'
        ? [
            [-a.starts0730!, a.averageFirstStart!, comparison.scores[0]!],
            [-b.starts0730!, b.averageFirstStart!, comparison.scores[1]!],
          ]
        : [
            [comparison.scores[0]!, a.comfort!, -a.difficulty!],
            [comparison.scores[1]!, b.comfort!, -b.difficulty!],
          ];
  let delta = 0,
    index = 0;
  for (; index < 3; index++) {
    delta = ranks[0]![index]! - ranks[1]![index]!;
    if (delta) break;
  }
  const reasons =
    preference === 'days'
      ? [
          'số ngày đến trường ít hơn',
          'điểm tổng kết cao hơn khi số ngày bằng nhau',
          'độ thoải mái cao hơn khi số ngày và điểm bằng nhau',
        ]
      : preference === 'later'
        ? [
            'ít ngày có buổi đầu lúc 07:30 hơn',
            'giờ bắt đầu trung bình trễ hơn khi số ngày 07:30 bằng nhau',
            'điểm tổng kết cao hơn khi các tiêu chí giờ học bằng nhau',
          ]
        : [
            'điểm tổng kết cao hơn',
            'độ thoải mái cao hơn khi điểm bằng nhau',
            'độ khó thấp hơn khi điểm và độ thoải mái bằng nhau',
          ];
  if (!delta)
    return none(
      'Hai phương án tương đương theo ưu tiên và các tiêu chí phân định đã chọn.',
    );
  const winner = delta > 0 ? 'A' : 'B';
  return {
    winner,
    text: `Phương án ${winner} phù hợp hơn: ${reasons[index]}. Áp dụng cho tuần đang xem, theo dữ liệu nguồn; không xác minh điều kiện đăng ký UIT.`,
  };
}
