import type { LocalGoal } from '../../local-db/types.ts';
import {
  formatStudyDate,
  studyDate,
  type PersonalStudyNote,
  type StudyTask,
} from './study.ts';

export const noteSources = {
  personal: 'Cá nhân',
  task: 'Công việc',
  goal: 'Mục tiêu',
} as const;
type NoteBase = {
  id: string;
  title: string;
  content: string;
  date: string;
  updatedAt?: string;
};
export type NotebookEntry = NoteBase &
  (
    | { source: 'personal'; original: PersonalStudyNote }
    | { source: 'task' | 'goal'; ref: string }
  );

export function notebookEntries(
  notes: PersonalStudyNote[],
  tasks: StudyTask[],
  goals: LocalGoal[],
) {
  const entries: NotebookEntry[] = notes.map((original) => ({
    id: `personal:${original.id}`,
    source: 'personal',
    original,
    title: original.title,
    content: original.content,
    date: studyDate(original.createdAt),
    updatedAt: original.updatedAt,
  }));
  for (const task of tasks) {
    if (!task.note.trim() || !task.noteCreatedAt) continue;
    entries.push({
      id: `task:${task.id}`,
      source: 'task',
      ref: task.id,
      title: task.title,
      content: task.note,
      date: studyDate(task.noteCreatedAt),
      updatedAt: task.noteUpdatedAt ?? undefined,
    });
  }
  for (const goal of goals) {
    for (const journal of goal.entries) {
      if (typeof journal.note !== 'string' || !journal.note.trim()) continue;
      entries.push({
        id: `goal:${goal.id}:${journal.date}`,
        source: 'goal',
        ref: goal.id,
        title: goal.title,
        content: journal.note,
        date: journal.date,
      });
    }
  }
  return entries.sort(
    (a, b) =>
      b.date.localeCompare(a.date) || a.title.localeCompare(b.title, 'vi'),
  );
}

export function notebookDocument(
  entries: NotebookEntry[],
  format: 'txt' | 'md',
  period: string,
) {
  const header = 'SỔ GHI CHÚ MYUIT';
  const oneLine = (value: string) => value.replace(/[\r\n]+/g, ' ');
  if (format === 'txt') {
    const rows = entries.map(
      (entry) =>
        `Tiêu đề: ${oneLine(entry.title)}\nNguồn: ${noteSources[entry.source]}\nNgày: ${formatStudyDate(entry.date)}\n\n${entry.content}`,
    );
    return `\uFEFF${header}\n${period}\n\n${rows.join('\n\n--------------------------------\n\n')}\n`;
  }
  const rows = entries.map((entry) => {
    const title = oneLine(entry.title).replace(
      /[\\`*_{}\[\]()#+.!|<>-]/g,
      '\\$&',
    );
    return `## ${title}\n\n- Nguồn: ${noteSources[entry.source]}\n- Ngày: ${formatStudyDate(entry.date)}\n\n${entry.content}`;
  });
  return `# ${header}\n\n${period}\n\n${rows.join('\n\n---\n\n')}\n`;
}
