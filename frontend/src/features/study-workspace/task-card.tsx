'use client';

import { useId, useState } from 'react';
import {
  CalendarDays,
  Check,
  ChevronDown,
  NotebookPen,
  Pencil,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { useStudyWrite } from './use-study-write';
import { StudyRepository } from '@/local-db/repositories/study.repository';
import {
  formatStudyDate,
  studyDate,
  taskStatusLabels,
  validProgress,
  type StudyTask,
  type TaskStatus,
} from '@/domain/study/study';
import { TaskForm } from './task-form';

export function TaskCard({
  task,
  status,
  expanded,
  toggle,
  onMove,
  onDelete,
  noteRequest,
}: {
  task: StudyTask;
  status: TaskStatus;
  expanded: boolean;
  toggle: () => void;
  onMove: (task: StudyTask) => void;
  onDelete: () => void;
  noteRequest: object | null;
}) {
  const id = useId();
  const [editing, setEditing] = useState<StudyTask>();
  const [noteOpen, setNoteOpen] = useState(!!noteRequest);
  const [previousRequest, setPreviousRequest] = useState(noteRequest);
  const [note, setNote] = useState<string | null>(null);
  const [noteBase, setNoteBase] = useState(task);
  const [custom, setCustom] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { busy, error, write } = useStudyWrite(
    note !== null || custom !== null,
  );
  if (noteRequest !== previousRequest) {
    setPreviousRequest(noteRequest);
    if (noteRequest) setNoteOpen(true);
  }
  const change = (action: Parameters<typeof StudyRepository.changeTask>[1]) =>
    StudyRepository.changeTask(task, action);
  const progress = (value: number) =>
    write(async () => {
      if (!validProgress(value))
        throw new Error('Nhập một số nguyên từ 0 đến 99.');
      await change({ type: 'progress', progress: value });
      setCustom(null);
    });

  return (
    <article className="study-task" data-status={status}>
      <div className="study-task-badges">
        <span className="study-kind-badge">
          {task.kind === 'deadline' ? 'Deadline' : 'Công việc'}
        </span>
        <span className="study-task-status">{taskStatusLabels[status]}</span>
      </div>
      <h3>
        <button
          type="button"
          className="study-task-title"
          aria-expanded={expanded}
          aria-controls={id}
          onClick={toggle}
        >
          {task.title}
          <ChevronDown size={17} aria-hidden="true" />
        </button>
      </h3>
      <p className="study-task-date">
        <CalendarDays size={15} aria-hidden="true" />
        {task.dueDate
          ? `Hạn ${formatStudyDate(task.dueDate)}`
          : 'Không đặt hạn'}
      </p>
      <div className="study-progress">
        <div>
          <span>Tiến độ</span>
          <strong>{task.progress}%</strong>
        </div>
        <progress
          aria-label={`Tiến độ của ${task.title}`}
          max={100}
          value={task.progress}
        />
      </div>
      <div id={id} hidden={!expanded} className="study-task-detail">
        {task.completedAt && (
          <p className="study-task-date">
            <Check size={15} aria-hidden="true" />
            Hoàn thành ngày {formatStudyDate(studyDate(task.completedAt))}
          </p>
        )}
        {!task.completedAt && (
          <div
            className="study-chips"
            role="group"
            aria-label="Tự đánh giá tiến độ"
          >
            {[25, 50, 75].map((value) => (
              <button
                key={value}
                type="button"
                disabled={busy}
                aria-pressed={task.progress === value}
                onClick={() => void progress(value)}
              >
                {value}%
              </button>
            ))}
            <button
              type="button"
              aria-expanded={custom !== null}
              disabled={busy}
              onClick={() =>
                setCustom(custom === null ? String(task.progress) : null)
              }
            >
              Khác
            </button>
          </div>
        )}
        {custom !== null && (
          <form
            className="study-custom-progress"
            onSubmit={(event) => {
              event.preventDefault();
              void progress(custom.trim() ? Number(custom) : NaN);
            }}
          >
            <label>
              Tiến độ (%)
              <input
                value={custom}
                inputMode="numeric"
                disabled={busy}
                onChange={(event) => setCustom(event.target.value)}
              />
            </label>
            <button type="submit" className="button secondary" disabled={busy}>
              Lưu tiến độ
            </button>
          </form>
        )}
      </div>
      <div className="study-actions study-task-actions">
        <button
          type="button"
          className="button primary"
          disabled={busy || custom !== null}
          onClick={() =>
            void write(async () => {
              const updated = await change({
                type: task.completedAt ? 'reopen' : 'complete',
              });
              if (updated) onMove(updated);
            })
          }
        >
          {task.completedAt ? (
            <RotateCcw size={15} aria-hidden="true" />
          ) : (
            <Check size={16} aria-hidden="true" />
          )}
          {task.completedAt ? 'Đánh dấu chưa hoàn thành' : 'Hoàn thành'}
        </button>
        <button
          type="button"
          className="button secondary"
          aria-expanded={noteOpen}
          onClick={() => setNoteOpen(!noteOpen)}
        >
          <NotebookPen size={15} aria-hidden="true" /> Ghi chú
          {task.note.trim() && (
            <span
              className="study-note-dot"
              title="Có ghi chú đã lưu"
              aria-hidden="true"
            />
          )}
        </button>
        <button
          type="button"
          className="button secondary"
          aria-expanded={!!editing}
          onClick={() => setEditing(editing ? undefined : task)}
          disabled={busy || !!editing}
        >
          <Pencil size={15} aria-hidden="true" /> Chỉnh sửa
        </button>
        <button
          type="button"
          className="button secondary"
          disabled={busy}
          onClick={() => setConfirmDelete(true)}
        >
          <Trash2 size={15} aria-hidden="true" /> Xóa công việc
        </button>
      </div>
      <div className="study-card-editors">
        {editing && (
          <TaskForm
            task={editing}
            cancel={() => setEditing(undefined)}
            save={async (fields) => {
              const updated = await StudyRepository.changeTask(editing, {
                type: 'fields',
                fields,
              });
              setEditing(undefined);
              if (updated) onMove(updated);
            }}
          />
        )}
        {noteOpen && (
          <form
            className="study-form"
            onSubmit={(event) => {
              event.preventDefault();
              void write(async () => {
                if (note === null) return;
                await StudyRepository.changeTask(noteBase, {
                  type: 'note',
                  note,
                });
                setNote(null);
              });
            }}
          >
            <label>
              Ghi chú công việc
              <textarea
                rows={4}
                value={note ?? task.note}
                disabled={busy}
                onChange={(event) => {
                  if (note === null) setNoteBase(task);
                  setNote(
                    event.target.value ===
                      (note === null ? task.note : noteBase.note)
                      ? null
                      : event.target.value,
                  );
                }}
              />
            </label>
            <div className="study-actions">
              {note !== null && (
                <button
                  type="button"
                  disabled={busy}
                  className="button secondary"
                  onClick={() => setNote(null)}
                >
                  Hủy sửa ghi chú
                </button>
              )}
              <button
                type="submit"
                className="button secondary"
                disabled={busy || note === null}
              >
                Lưu ghi chú
              </button>
            </div>
          </form>
        )}
        {confirmDelete && (
          <div
            className="study-confirm"
            role="group"
            aria-label="Xác nhận xóa công việc"
          >
            <p>
              {task.note.trim()
                ? 'Xóa công việc này sẽ xóa cả ghi chú đi kèm.'
                : 'Bạn muốn xóa công việc này?'}
            </p>
            <div className="study-actions">
              <button
                type="button"
                className="button secondary"
                disabled={busy}
                onClick={() => setConfirmDelete(false)}
              >
                Hủy
              </button>
              <button
                type="button"
                className="button danger"
                disabled={busy}
                onClick={() =>
                  void write(async () => {
                    await change({ type: 'delete' });
                    onDelete();
                  })
                }
              >
                Xác nhận xóa
              </button>
            </div>
          </div>
        )}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </article>
  );
}
