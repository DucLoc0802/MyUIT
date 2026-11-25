export type GoalStatus = 'active' | 'completed' | 'archived';
export interface DailyEntry {
  date: string;
  checkedIn: boolean;
  note: string;
  rating: number | null;
}
export interface Goal {
  id: string;
  title: string;
  description: string;
  startDate: string;
  endDate: string;
  status: GoalStatus;
  completedAt?: string | null;
  reminder: boolean;
  color: 'blue' | 'violet' | 'amber';
  entries: DailyEntry[];
  statistics?: {
    asOfDate: string;
    currentStreak: number;
    totalStudyDays: number;
    remainingDays: number;
  };
}
// Live summaries are owned by the API. Never substitute a local calculation.
export function goalSummary(goal: Goal, today: string, mode: 'api' | 'demo') {
  if (mode === 'demo') return statistics(goal, completionDate(goal) ?? today);
  return {
    streak: goal.statistics?.currentStreak ?? '—',
    total: goal.statistics?.totalStudyDays ?? '—',
    remaining: goal.statistics?.remainingDays ?? '—',
  };
}
export const DEFAULT_TIMEZONE = 'Asia/Ho_Chi_Minh';
export function completionDate(goal: Goal, timezone = DEFAULT_TIMEZONE) {
  return goal.completedAt
    ? localDate(new Date(goal.completedAt), timezone)
    : null;
}
// Isolated demo lifecycle only; real transitions and timestamps belong to the server.
export function transitionDemoGoal(
  goal: Goal,
  status: 'active' | 'completed',
  now = new Date(),
): Goal {
  if (status === 'completed' && goal.status === 'archived')
    throw new Error('Mở lại mục tiêu đã lưu trữ trước khi hoàn thành.');
  return {
    ...goal,
    status,
    completedAt:
      status === 'active'
        ? null
        : goal.status === 'completed'
          ? (goal.completedAt ?? null)
          : now.toISOString(),
    reminder: false,
  };
}
export function localDate(
  now = new Date(),
  timezone = DEFAULT_TIMEZONE,
): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const part = (type: string) =>
    parts.find((p) => p.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}
export function shiftDate(date: string, days: number): string {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}
export function daysBetween(start: string, end: string): number {
  return Math.round(
    (Date.parse(`${end}T12:00:00Z`) - Date.parse(`${start}T12:00:00Z`)) /
      86400000,
  );
}
export function formatDate(
  date: string,
  options?: Intl.DateTimeFormatOptions,
): string {
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    ...options,
    timeZone: 'UTC',
  }).format(new Date(`${date}T12:00:00Z`));
}
export function canEditDate(goal: Goal, date: string, today: string): boolean {
  return (
    goal.status === 'active' &&
    date >= goal.startDate &&
    date <= goal.endDate &&
    date <= today
  );
}
export function statistics(goal: Goal, today: string) {
  const checked = new Set(
    goal.entries
      .filter(
        (e) =>
          e.checkedIn &&
          e.date >= goal.startDate &&
          e.date <= goal.endDate &&
          e.date <= today,
      )
      .map((e) => e.date),
  );
  let cursor = checked.has(today) ? today : shiftDate(today, -1);
  let streak = 0;
  while (checked.has(cursor)) {
    streak++;
    cursor = shiftDate(cursor, -1);
  }
  return {
    streak,
    total: checked.size,
    remaining: Math.max(
      0,
      daysBetween(
        today < goal.startDate ? goal.startDate : today,
        goal.endDate,
      ) + 1,
    ),
  };
}
export type DayState = 'studied' | 'missed' | 'today' | 'unavailable';
export function ratingBand(rating: number): 'low' | 'medium' | 'high' {
  return rating <= 3 ? 'low' : rating <= 7 ? 'medium' : 'high';
}
// Presentation only: attendance, editability and server statistics stay independent.
export function dayPresentation(
  goal: Goal,
  date: string,
  today: string,
  timezone = DEFAULT_TIMEZONE,
) {
  const state = dayState(goal, date, today, timezone);
  const entry = goal.entries.find((item) => item.date === date);
  if (state === 'studied') {
    const band = entry?.rating == null ? 'unrated' : ratingBand(entry.rating);
    return {
      state,
      className: `${state} rating-${band}`,
      label:
        entry?.rating == null
          ? 'Đã điểm danh · Chưa đánh giá'
          : `Đã điểm danh · Tự đánh giá ${entry.rating}/10`,
    };
  }
  return {
    state,
    className: state,
    label:
      state === 'missed'
        ? 'Chưa điểm danh'
        : state === 'today'
          ? 'Hôm nay · Chưa điểm danh'
          : date < goal.startDate || date > goal.endDate
            ? 'Ngoài thời gian mục tiêu'
            : date > today
              ? 'Chưa đến ngày'
              : 'Ngoài thời gian có thể ghi nhận',
  };
}
export function dayState(
  goal: Goal,
  date: string,
  today: string,
  timezone = DEFAULT_TIMEZONE,
): DayState {
  const completed = completionDate(goal, timezone);
  if (date < goal.startDate || date > goal.endDate || date > today)
    return 'unavailable';
  if (goal.entries.some((e) => e.date === date && e.checkedIn))
    return 'studied';
  if (completed && date > completed) return 'unavailable';
  return date === today ? 'today' : 'missed';
}
export function setEntry(
  goal: Goal,
  date: string,
  update: Partial<Omit<DailyEntry, 'date'>>,
  today: string,
): Goal {
  if (!canEditDate(goal, date, today))
    throw new Error('Ngày này không thể chỉnh sửa.');
  if (
    update.rating != null &&
    (!Number.isInteger(update.rating) ||
      update.rating < 1 ||
      update.rating > 10)
  )
    throw new Error('Tự đánh giá phải từ 1 đến 10.');
  const existing = goal.entries.find((e) => e.date === date) ?? {
    date,
    checkedIn: false,
    note: '',
    rating: null,
  };
  const entry = { ...existing, ...update };
  return {
    ...goal,
    entries: [...goal.entries.filter((e) => e.date !== date), entry].sort(
      (a, b) => a.date.localeCompare(b.date),
    ),
  };
}
export function validateGoal(
  input: Pick<Goal, 'title' | 'description' | 'startDate' | 'endDate'>,
): string | null {
  if (!input.title.trim() || input.title.trim().length > 120)
    return 'Tên mục tiêu cần có từ 1 đến 120 ký tự.';
  if (input.description.length > 2000) return 'Mô tả tối đa 2.000 ký tự.';
  const valid = (date: string) =>
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    !Number.isNaN(Date.parse(date)) &&
    new Date(date).toISOString().slice(0, 10) === date;
  if (!valid(input.startDate) || !valid(input.endDate))
    return 'Vui lòng nhập ngày hợp lệ.';
  if (input.startDate > input.endDate)
    return 'Ngày kết thúc phải bằng hoặc sau ngày bắt đầu.';
  return null;
}
