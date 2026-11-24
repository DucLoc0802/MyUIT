import { LocalDatabase } from '../database.ts';
import {
  validateTaskFields,
  validProgress,
  type PersonalStudyNote,
  type StudyTask,
  type TaskFields,
} from '../../domain/study/study.ts';

type TaskChange =
  | { type: 'fields'; fields: TaskFields }
  | { type: 'note'; note: string }
  | { type: 'progress'; progress: number }
  | { type: 'complete' }
  | { type: 'reopen' }
  | { type: 'delete' };

export class StudyRepository {
  static tasks() {
    return LocalDatabase.getAll<StudyTask>('study_tasks');
  }

  static notes() {
    return LocalDatabase.getAll<PersonalStudyNote>('study_notes');
  }

  static createTask(fields: TaskFields) {
    const now = new Date().toISOString();
    return LocalDatabase.put<StudyTask>('study_tasks', {
      ...validateTaskFields(fields),
      id: crypto.randomUUID(),
      createdAt: now,
      updatedAt: now,
      completedAt: null,
      progress: 0,
      lastUnfinishedProgress: 0,
      note: '',
      noteCreatedAt: null,
      noteUpdatedAt: null,
    });
  }

  static async changeTask(previous: StudyTask, change: TaskChange) {
    return LocalDatabase.transaction(
      ['study_tasks'],
      'readwrite',
      async (tx) => {
        const task = await tx.get<StudyTask>('study_tasks', previous.id);
        if (!task) throw new Error('Công việc đã bị xóa.');
        if (task.updatedAt !== previous.updatedAt)
          throw new Error(
            'Công việc đã thay đổi ở nơi khác. Hãy mở lại để sửa.',
          );
        const now = nextRevision(task.updatedAt);
        switch (change.type) {
          case 'delete':
            await tx.delete('study_tasks', task.id);
            return;
          case 'fields':
            Object.assign(task, validateTaskFields(change.fields));
            break;
          case 'note':
            task.note = change.note.trim() ? change.note : '';
            task.noteCreatedAt = task.note ? (task.noteCreatedAt ?? now) : null;
            task.noteUpdatedAt = task.note ? now : null;
            break;
          case 'progress':
            if (task.completedAt || !validProgress(change.progress))
              throw new Error(
                'Nhập số nguyên từ 0 đến 99 cho công việc chưa hoàn thành.',
              );
            task.progress = task.lastUnfinishedProgress = change.progress;
            break;
          case 'complete':
            task.completedAt ??= now;
            task.progress = 100;
            break;
          case 'reopen':
            task.completedAt = null;
            task.progress = task.lastUnfinishedProgress;
            break;
        }
        task.updatedAt = now;
        await tx.put('study_tasks', task);
        return task;
      },
    );
  }

  static async saveNote(
    title: string,
    content: string,
    previous?: PersonalStudyNote,
  ) {
    title = title.trim();
    if (!title || !content.trim())
      throw new Error('Hãy nhập tiêu đề và nội dung ghi chú.');
    return LocalDatabase.transaction(
      ['study_notes'],
      'readwrite',
      async (tx) => {
        if (previous) {
          const current = await tx.get<PersonalStudyNote>(
            'study_notes',
            previous.id,
          );
          if (!current || current.updatedAt !== previous.updatedAt)
            throw new Error(
              'Ghi chú đã thay đổi ở nơi khác. Hãy mở lại để sửa.',
            );
        }
        const now = nextRevision(previous?.updatedAt);
        const note: PersonalStudyNote = {
          id: previous?.id ?? crypto.randomUUID(),
          title,
          content,
          createdAt: previous?.createdAt ?? now,
          updatedAt: now,
        };
        await tx.put('study_notes', note);
        return note;
      },
    );
  }

  static async deleteNote(previous: PersonalStudyNote) {
    return LocalDatabase.transaction(
      ['study_notes'],
      'readwrite',
      async (tx) => {
        const current = await tx.get<PersonalStudyNote>(
          'study_notes',
          previous.id,
        );
        if (!current || current.updatedAt !== previous.updatedAt)
          throw new Error('Ghi chú đã thay đổi ở nơi khác. Hãy mở lại để xóa.');
        await tx.delete('study_notes', previous.id);
      },
    );
  }
}

function nextRevision(previous?: string) {
  return new Date(
    Math.max(Date.now(), previous ? Date.parse(previous) + 1 : 0),
  ).toISOString();
}
