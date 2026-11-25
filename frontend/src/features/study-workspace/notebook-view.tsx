'use client';

import { useCallback, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Download,
  NotebookPen,
  Plus,
  Target,
} from 'lucide-react';
import * as Popover from '@radix-ui/react-popover';
import {
  formatStudyDate,
  shiftStudyPeriod,
  studyDate,
  studyPeriod,
  type PersonalStudyNote,
  type StudyPeriod,
  type StudyTask,
} from '@/domain/study/study';
import {
  notebookDocument,
  notebookEntries,
  noteSources,
  type NotebookEntry,
} from '@/domain/study/notebook';
import { StudyRepository } from '@/local-db/repositories/study.repository';
import { useGoalNotes, usePersonalNotes } from './use-study-records';
import { useStudyWrite } from './use-study-write';

const periods = { day: 'Ngày', week: 'Tuần', month: 'Tháng' } as const;
const sourceIcons = {
  personal: NotebookPen,
  task: ClipboardList,
  goal: Target,
} as const;

function NoteSource({ source }: { source: NotebookEntry['source'] }) {
  const Icon = sourceIcons[source];
  return (
    <span className="study-source" data-source={source}>
      <Icon size={13} aria-hidden="true" />
      {noteSources[source]}
    </span>
  );
}

export function NotebookView({
  active,
  today,
  tasks,
  taskLoading,
  taskError,
  openTask,
  openGoal,
}: {
  active: boolean;
  today: string;
  tasks: StudyTask[];
  taskLoading: boolean;
  taskError: string;
  openTask: (id: string) => void;
  openGoal: (id: string) => void;
}) {
  const personal = usePersonalNotes(active);
  const goals = useGoalNotes(active);
  const [period, setPeriod] = useState<StudyPeriod>('day');
  const [date, setDate] = useState<string | null>(null);
  const [entryId, setEntryId] = useState<string | null>(null);
  const [editor, setEditor] = useState<{ original?: PersonalStudyNote } | null>(
    null,
  );
  const readingTitle = useRef<HTMLHeadingElement>(null);
  const notebookTitle = useRef<HTMLHeadingElement>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { error, busy, write } = useStudyWrite();
  const entries = useMemo(
    () => notebookEntries(personal.rows, tasks, goals.rows),
    [personal.rows, tasks, goals.rows],
  );
  const current = entries.find((entry) => entry.id === entryId);
  const selectedDate = date ?? today;
  if (!selectedDate) return null;
  const { from, to } = studyPeriod(selectedDate, period);
  const matching = entries.filter(
    (entry) => entry.date >= from && entry.date <= to,
  );
  const grouped = new Map<string, NotebookEntry[]>();
  for (const entry of matching) {
    const group = grouped.get(entry.date);
    if (group) group.push(entry);
    else grouped.set(entry.date, [entry]);
  }
  const periodTitle =
    period === 'day'
      ? `${from === today ? 'Hôm nay · ' : ''}${formatStudyDate(from)}`
      : period === 'month'
        ? `Tháng ${from.slice(5, 7)}/${from.slice(0, 4)}`
        : `${formatStudyDate(from)} – ${formatStudyDate(to)}`;
  const loading = personal.loading || goals.loading || taskLoading;
  const readError = personal.error || goals.error || taskError;

  function closeDetails() {
    setEntryId(null);
    setConfirmDelete(false);
  }

  function returnToIndex() {
    closeDetails();
    requestAnimationFrame(() => notebookTitle.current?.focus());
  }

  function selectNote(id: string) {
    setEntryId(id);
    setConfirmDelete(false);
    requestAnimationFrame(() => readingTitle.current?.focus());
  }

  function newNote() {
    closeDetails();
    setEditor({});
  }

  return (
    <section
      className="study-section study-notebook"
      aria-label="Sổ ghi chú"
      data-detail={!!current || !!editor}
    >
      <header
        className="study-surface-heading study-notebook-heading"
        inert={!!editor || busy}
      >
        <div>
          <h2 ref={notebookTitle} tabIndex={-1}>
            Sổ ghi chú
          </h2>
          <p>Đọc lại ghi chú cá nhân, công việc và mục tiêu.</p>
        </div>
        <button className="button primary" type="button" onClick={newNote}>
          <Plus size={17} aria-hidden="true" /> Ghi chú mới
        </button>
      </header>
      <div className="study-notebook-layout">
        <div className="study-notebook-index" inert={!!editor || busy}>
          <div className="study-index-tools">
            <div
              className="study-statuses study-periods"
              role="group"
              aria-label="Khoảng thời gian ghi chú"
            >
              {Object.entries(periods).map(([id, label]) => (
                <button
                  type="button"
                  key={id}
                  aria-pressed={id === period}
                  onClick={() => {
                    setPeriod(id as StudyPeriod);
                    closeDetails();
                  }}
                >
                  {label}
                </button>
              ))}
            </div>

            {!!matching.length && !loading && !readError && (
              <ExportButtons
                entries={matching}
                title={periodTitle}
                date={from}
                label="Xuất ghi chú trong khoảng đang xem"
              />
            )}
          </div>
          <div className="study-date-navigation">
            <button
              type="button"
              aria-label="Khoảng thời gian trước"
              onClick={() => {
                setDate(shiftStudyPeriod(selectedDate, period, -1));
                closeDetails();
              }}
            >
              <ChevronLeft size={18} aria-hidden="true" />
            </button>
            <strong aria-live="polite">{periodTitle}</strong>
            <button
              type="button"
              aria-label="Khoảng thời gian sau"
              onClick={() => {
                setDate(shiftStudyPeriod(selectedDate, period, 1));
                closeDetails();
              }}
            >
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          </div>
          {(loading || readError) && (
            <p role={readError ? 'alert' : 'status'}>
              {readError || 'Đang tải ghi chú…'}
            </p>
          )}
          {entryId && !current && !loading && !readError && (
            <p role="status">Ghi chú này không còn tồn tại.</p>
          )}
          {!loading && !readError && !matching.length && (
            <div className="study-empty-state study-notebook-empty">
              <span className="study-icon-tile">
                <NotebookPen size={21} aria-hidden="true" />
              </span>
              <strong>Chưa có ghi chú trong khoảng thời gian này.</strong>
            </div>
          )}

          <div className="study-notebook-list">
            {[...grouped].map(([day, notes]) => {
              const list = notes.map((entry) => (
                <button
                  key={entry.id}
                  data-source={entry.source}
                  aria-pressed={entry.id === entryId}
                  aria-label={`${entry.title} · ${noteSources[entry.source]}`}
                  className="study-note-item"
                  type="button"
                  onClick={() => selectNote(entry.id)}
                >
                  <strong>{entry.title}</strong>
                  <span className="study-note-preview">{entry.content}</span>
                  <span className="study-note-meta">
                    <NoteSource source={entry.source} />
                    {period === 'day' && (
                      <time dateTime={entry.date}>
                        {formatStudyDate(entry.date)}
                      </time>
                    )}
                  </span>
                </button>
              ));
              return period === 'month' ? (
                <details className="study-note-date" key={day}>
                  <summary>
                    <CalendarDays size={16} aria-hidden="true" />
                    <strong>{formatStudyDate(day)}</strong>
                    <span>{notes.length} ghi chú</span>
                    <ChevronDown size={16} aria-hidden="true" />
                  </summary>
                  <div className="study-notebook-list">{list}</div>
                </details>
              ) : (
                <div className="study-notebook-list" key={day}>
                  {period === 'week' && (
                    <h3 className="study-note-date">{formatStudyDate(day)}</h3>
                  )}
                  {list}
                </div>
              );
            })}
          </div>
        </div>
        <section
          className="study-reading-pane"
          aria-label="Nội dung ghi chú"
          data-filled={!!current || !!editor}
          hidden={!matching.length && !current && !editor}
        >
          {editor ? (
            <NoteEditor
              original={editor.original}
              cancel={() => {
                setEditor(null);
                requestAnimationFrame(() =>
                  (current
                    ? readingTitle.current
                    : notebookTitle.current
                  )?.focus(),
                );
              }}
              save={async (title, content) => {
                const note = await StudyRepository.saveNote(
                  title,
                  content,
                  editor.original,
                );
                setEditor(null);
                selectNote(`personal:${note.id}`);
              }}
            />
          ) : current ? (
            <>
              <button
                className="button secondary study-back"
                type="button"
                onClick={returnToIndex}
              >
                <ChevronLeft size={16} aria-hidden="true" /> Danh sách ghi chú
              </button>
              <header className="study-detail-heading">
                <h2 ref={readingTitle} tabIndex={-1}>
                  {current.title}
                </h2>
                <p>
                  <NoteSource source={current.source} />{' '}
                  {formatStudyDate(current.date)}
                  {current.updatedAt &&
                    studyDate(current.updatedAt) !== current.date &&
                    ` · Sửa ngày ${formatStudyDate(studyDate(current.updatedAt))}`}
                </p>
              </header>
              <div className="study-note-text">{current.content}</div>
              <div className="study-actions">
                {current.source === 'personal' ? (
                  <>
                    <button
                      type="button"
                      className="button secondary"
                      disabled={busy}
                      onClick={() => {
                        setEditor({ original: current.original });
                        setConfirmDelete(false);
                      }}
                    >
                      Chỉnh sửa
                    </button>
                    <button
                      type="button"
                      className="button secondary"
                      disabled={busy}
                      onClick={() => setConfirmDelete(true)}
                    >
                      Xóa ghi chú
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="button secondary"
                    onClick={() => {
                      if (current.source === 'task') openTask(current.ref);
                      else openGoal(current.ref);
                    }}
                  >
                    {current.source === 'task'
                      ? 'Đi đến công việc'
                      : 'Đi đến mục tiêu'}
                  </button>
                )}
                <ExportButtons
                  entries={[current]}
                  title={formatStudyDate(current.date)}
                  date={current.date}
                  label="Xuất ghi chú này"
                  side="top"
                />
              </div>
              {confirmDelete && current.source === 'personal' && (
                <div
                  className="study-confirm"
                  role="group"
                  aria-label="Xác nhận xóa ghi chú"
                >
                  <p>Bạn muốn xóa vĩnh viễn ghi chú này?</p>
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
                          await StudyRepository.deleteNote(current.original);
                          returnToIndex();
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
            </>
          ) : (
            !!matching.length && (
              <div className="study-reading-empty">
                <span className="study-icon-tile">
                  <BookOpen size={27} aria-hidden="true" />
                </span>
                <strong>Chọn một ghi chú để đọc</strong>
                <p>Nội dung và các thao tác của ghi chú sẽ hiện tại đây.</p>
              </div>
            )
          )}
        </section>
      </div>
    </section>
  );
}

function NoteEditor({
  original,
  save,
  cancel,
}: {
  original?: PersonalStudyNote;
  save: (title: string, content: string) => Promise<void>;
  cancel: () => void;
}) {
  const [title, setTitle] = useState(original?.title ?? '');
  const focusTitle = useCallback((element: HTMLInputElement | null) => {
    element?.focus();
  }, []);
  const [content, setContent] = useState(original?.content ?? '');
  const { error, busy, write } = useStudyWrite(
    title !== (original?.title ?? '') || content !== (original?.content ?? ''),
  );
  return (
    <form
      className="study-form"
      onSubmit={(event) => {
        event.preventDefault();
        void write(() => save(title, content));
      }}
    >
      <h2>{original ? 'Chỉnh sửa ghi chú' : 'Ghi chú mới'}</h2>
      <fieldset disabled={busy}>
        <label>
          Tiêu đề
          <input
            ref={focusTitle}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
        </label>
        <label>
          Nội dung
          <textarea
            rows={8}
            value={content}
            onChange={(event) => setContent(event.target.value)}
          />
        </label>
        <div className="study-actions">
          <button type="button" className="button secondary" onClick={cancel}>
            Hủy
          </button>
          <button className="button primary" type="submit">
            Xong
          </button>
        </div>
      </fieldset>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}

function ExportButtons({
  entries,
  title,
  date,
  label,
  side = 'bottom',
}: {
  entries: NotebookEntry[];
  title: string;
  date: string;
  label: string;
  side?: 'top' | 'bottom';
}) {
  function download(format: 'txt' | 'md') {
    const blob = new Blob([notebookDocument(entries, format, title)], {
      type:
        format === 'txt'
          ? 'text/plain;charset=utf-8'
          : 'text/markdown;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `myuit-ghi-chu-${date}.${format}`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <Popover.Root>
      <Popover.Trigger className="study-export-trigger" aria-label={label}>
        <Download size={16} aria-hidden="true" />
        <span>Xuất ghi chú</span>
        <ChevronDown size={13} aria-hidden="true" />
      </Popover.Trigger>
      <Popover.Content
        className="study-export-options"
        sideOffset={6}
        side={side}
        align="end"
        collisionPadding={16}
        aria-label={label}
      >
        <p>{title}</p>
        <Popover.Close
          className="button secondary"
          onClick={() => download('txt')}
        >
          Tải TXT
        </Popover.Close>
        <Popover.Close
          className="button secondary"
          onClick={() => download('md')}
        >
          Tải Markdown
        </Popover.Close>
      </Popover.Content>
    </Popover.Root>
  );
}
