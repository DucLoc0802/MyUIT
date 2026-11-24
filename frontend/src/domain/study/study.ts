import { DateTime } from 'luxon';

export const STUDY_ZONE = 'Asia/Ho_Chi_Minh';
export type TaskKind = 'task' | 'deadline';
export type TaskStatus = 'active' | 'overdue' | 'completed';
export type StudyPeriod = 'day' | 'week' | 'month';
export type TaskFields = {
  title: string;
  kind: TaskKind;
  dueDate: string | null;
};

export type StudyTask = TaskFields & {
  id: string;
  progress: number;
  lastUnfinishedProgress: number;
  completedAt: string | null;
  note: string;
  noteCreatedAt: string | null;
  noteUpdatedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type PersonalStudyNote = {
  id: string;
  title: string;
  content: string;
  createdAt: string;
  updatedAt: string;
};

export const taskStatusLabels = {
  active: 'Đang làm',
  overdue: 'Trễ hạn',
  completed: 'Đã hoàn thành',
} satisfies Record<TaskStatus, string>;

export function studyDate(value: number | string) {
  const date =
    typeof value === 'number'
      ? DateTime.fromMillis(value, { zone: STUDY_ZONE })
      : DateTime.fromISO(value, { zone: STUDY_ZONE });
  return date.toISODate() ?? '';
}

function validDate(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^\d{4}-\d\d-\d\d$/.test(value) &&
    studyDate(value) === value
  );
}

export function formatStudyDate(value: string, short = false) {
  const [year, month, day] = value.split('-');
  return `${day}/${month}/${short ? year?.slice(-2) : year}`;
}

export function parseDueDate(value: string) {
  if (!value.trim()) return null;
  const match = /^(\d\d)\/(\d\d)\/(\d\d)$/.exec(value.trim());
  const date = match && `20${match[3]}-${match[2]}-${match[1]}`;
  if (!validDate(date))
    throw new Error('Nhập ngày hợp lệ theo dạng dd/mm/yy, ví dụ 28/11/26.');
  return date;
}

export function validateTaskFields(fields: TaskFields): TaskFields {
  const title = fields.title.trim();
  if (!title) throw new Error('Hãy nhập tên hoạt động.');
  if (fields.kind !== 'task' && fields.kind !== 'deadline')
    throw new Error('Loại hoạt động không hợp lệ.');
  if (fields.dueDate === null) {
    if (fields.kind === 'deadline')
      throw new Error('Deadline cần có hạn hoàn thành.');
  } else if (!validDate(fields.dueDate)) {
    throw new Error('Hạn hoàn thành không hợp lệ.');
  }
  return { ...fields, title };
}

export function validProgress(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 0 &&
    value < 100
  );
}

export function taskStatus(task: StudyTask, today: string): TaskStatus {
  if (task.completedAt) return 'completed';
  return task.dueDate && task.dueDate < today ? 'overdue' : 'active';
}

export function compareTasks(a: StudyTask, b: StudyTask, status: TaskStatus) {
  if (status === 'completed')
    return b.completedAt!.localeCompare(a.completedAt!);
  const dates =
    status === 'overdue'
      ? b.dueDate!.localeCompare(a.dueDate!)
      : (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999');
  return dates || b.createdAt.localeCompare(a.createdAt);
}

export function studyPeriod(date: string, period: StudyPeriod) {
  const start = DateTime.fromISO(date, { zone: STUDY_ZONE }).startOf(period);
  return { from: start.toISODate()!, to: start.endOf(period).toISODate()! };
}

export function shiftStudyPeriod(
  date: string,
  period: StudyPeriod,
  direction: number,
) {
  return DateTime.fromISO(studyPeriod(date, period).from, { zone: STUDY_ZONE })
    .plus({ [period]: direction })
    .toISODate()!;
}

function nonempty(value: unknown): value is string {
  return typeof value === 'string' && !!value.trim();
}

function instant(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^\d{4}-\d\d-\d\dT/.test(value) &&
    Number.isFinite(Date.parse(value))
  );
}

export function isPersonalStudyNote(row: Record<string, unknown>) {
  return (
    nonempty(row.title) &&
    nonempty(row.content) &&
    instant(row.createdAt) &&
    instant(row.updatedAt)
  );
}

export function isStudyTask(row: Record<string, unknown>) {
  return (
    nonempty(row.title) &&
    (row.kind === 'task' || row.kind === 'deadline') &&
    (validDate(row.dueDate) || (row.kind === 'task' && row.dueDate === null)) &&
    validProgress(row.lastUnfinishedProgress) &&
    (row.completedAt === null
      ? validProgress(row.progress)
      : instant(row.completedAt) && row.progress === 100) &&
    typeof row.note === 'string' &&
    (row.note.trim()
      ? instant(row.noteCreatedAt) && instant(row.noteUpdatedAt)
      : row.noteCreatedAt === null && row.noteUpdatedAt === null) &&
    instant(row.createdAt) &&
    instant(row.updatedAt)
  );
}

export function studyTaskHref(id: string) {
  return `/study?task=${encodeURIComponent(id)}`;
}

export function datedTasks(tasks: StudyTask[]) {
  return tasks
    .filter(
      (task): task is StudyTask & { dueDate: string } => task.dueDate !== null,
    )
    .sort(
      (a, b) =>
        a.dueDate.localeCompare(b.dueDate) ||
        a.title.localeCompare(b.title, 'vi'),
    );
}
