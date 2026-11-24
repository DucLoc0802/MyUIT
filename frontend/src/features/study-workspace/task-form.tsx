'use client';

import { useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  formatStudyDate,
  parseDueDate,
  type StudyTask,
  type TaskFields,
  type TaskKind,
} from '@/domain/study/study';
import { useStudyWrite } from './use-study-write';

const suggestions = [
  'Nộp báo cáo môn ',
  'Làm bài tập môn ',
  'Ôn thi môn ',
  'Chuẩn bị thuyết trình ',
];

export function TaskForm({
  task,
  save,
  cancel,
}: {
  task?: StudyTask;
  save: (fields: TaskFields) => Promise<void>;
  cancel?: () => void;
}) {
  const id = useId();
  const initialDate = task?.dueDate ? formatStudyDate(task.dueDate, true) : '';
  const [title, setTitle] = useState(task?.title ?? '');
  const [kind, setKind] = useState<TaskKind>(task?.kind ?? 'task');
  const [date, setDate] = useState(initialDate);
  const input = useRef<HTMLInputElement>(null);
  const { busy, error, write } = useStudyWrite(
    title !== (task?.title ?? '') ||
      kind !== (task?.kind ?? 'task') ||
      date !== initialDate,
  );
  function suggest(prefix: string) {
    const next = title.trim() ? title : prefix;
    flushSync(() => setTitle(next));
    const element = input.current;
    if (element) {
      element.focus();
      element.setSelectionRange(next.length, next.length);
    }
  }
  return (
    <form
      className="study-form"
      onSubmit={(event) => {
        event.preventDefault();
        void write(async () => {
          await save({ title, kind, dueDate: parseDueDate(date) });
          if (!task) {
            setTitle('');
            setKind('task');
            setDate('');
          }
        });
      }}
    >
      <fieldset disabled={busy}>
        <label>
          Tên hoạt động
          <input
            ref={input}
            value={title}
            placeholder="Bạn cần làm gì?"
            onChange={(event) => setTitle(event.target.value)}
          />
        </label>
        {!task && (
          <div className="study-chips" aria-label="Gợi ý tên hoạt động">
            {suggestions.map((prefix) => (
              <button
                type="button"
                key={prefix}
                disabled={!!title.trim()}
                onClick={() => suggest(prefix)}
              >
                {prefix.trimEnd()}...
              </button>
            ))}
          </div>
        )}
        <div className="study-form-fields">
          <fieldset className="study-kind">
            <legend>Loại hoạt động</legend>
            {(['task', 'deadline'] as const).map((value) => (
              <label key={value}>
                <input
                  type="radio"
                  name={id}
                  checked={kind === value}
                  onChange={() => setKind(value)}
                />
                {value === 'task' ? 'Công việc' : 'Deadline'}
              </label>
            ))}
          </fieldset>
          <label>
            Hạn hoàn thành{' '}
            <small>({kind === 'deadline' ? 'bắt buộc' : 'tùy chọn'})</small>
            <input
              value={date}
              placeholder="dd/mm/yy"
              maxLength={8}
              aria-required={kind === 'deadline'}
              onChange={(event) => setDate(event.target.value)}
            />
          </label>
        </div>
        <div className="study-actions">
          {cancel && (
            <button type="button" className="button secondary" onClick={cancel}>
              Hủy
            </button>
          )}
          <button className="button primary" type="submit">
            {task ? 'Lưu thay đổi' : 'Thêm hoạt động'}
          </button>
        </div>
      </fieldset>
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
    </form>
  );
}
