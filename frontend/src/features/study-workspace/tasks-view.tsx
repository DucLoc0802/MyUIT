'use client';

import {
  CheckCircle2,
  CircleAlert,
  ClipboardList,
  Clock3,
  Plus,
  X,
} from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import {
  compareTasks,
  taskStatus,
  taskStatusLabels,
  type StudyTask,
  type TaskStatus,
} from '@/domain/study/study';
import { StudyRepository } from '@/local-db/repositories/study.repository';
import { TaskCard } from './task-card';
import { TaskForm } from './task-form';

const statuses = [
  { id: 'active', icon: Clock3, empty: 'Chưa có công việc đang làm.' },
  { id: 'overdue', icon: CircleAlert, empty: 'Không có công việc trễ hạn.' },
  {
    id: 'completed',
    icon: CheckCircle2,
    empty: 'Chưa có công việc hoàn thành.',
  },
] as const;

export function TasksView({
  tasks,
  today,
  loading,
  error,
  target,
}: {
  tasks: StudyTask[];
  today: string;
  loading: boolean;
  error: string;
  target: { id: string; note: boolean } | null;
}) {
  const [group, setGroup] = useState<TaskStatus>('active');
  const [openId, setOpenId] = useState<string | null>(null);
  const [previousTarget, setPreviousTarget] = useState<typeof target>(null);
  const [notice, setNotice] = useState('');
  const [creating, setCreating] = useState(false);
  const creationId = useId();
  const creation = useRef<HTMLElement>(null);
  const focused = useRef<HTMLDivElement>(null);
  const selected = target && tasks.find((task) => task.id === target.id);
  if (selected && previousTarget !== target) {
    setPreviousTarget(target);
    setGroup(taskStatus(selected, today));
    setOpenId(selected.id);
  }
  useEffect(() => {
    if (selected?.id && openId === selected.id && target === previousTarget)
      focused.current?.focus();
  }, [target, selected?.id, openId, previousTarget]);

  function move(task: StudyTask) {
    setGroup(taskStatus(task, today));
    setOpenId(task.id);
  }
  const grouped = tasks.filter((task) => taskStatus(task, today) === group);
  const counts = { active: 0, overdue: 0, completed: 0 };
  for (const task of tasks) counts[taskStatus(task, today)]++;
  const ordered = [...tasks].sort((a, b) => {
    const status = taskStatus(a, today);
    return status === taskStatus(b, today)
      ? compareTasks(a, b, status)
      : status.localeCompare(taskStatus(b, today));
  });
  return (
    <div className="study-section study-tasks-surface">
      <header className="study-surface-heading">
        <div>
          <h2>Công việc học tập</h2>
          <p>Theo dõi công việc, hạn nộp và tiến độ của bạn.</p>
        </div>
      </header>
      <dl className="study-overview" aria-label="Tổng quan công việc">
        {statuses.map(({ id, icon: Icon }) => (
          <div key={id} data-status={id}>
            <Icon size={17} aria-hidden="true" />
            <dt>{taskStatusLabels[id]}</dt>
            <dd>{loading || error ? '–' : counts[id]}</dd>
          </div>
        ))}
      </dl>
      <div className="study-task-layout">
        <section
          className="study-creation"
          ref={creation}
          data-open={creating}
          aria-labelledby={creationId + '-title'}
        >
          <div className="study-creation-trigger">
            <button
              className="button primary"
              type="button"
              aria-label={creating ? 'Thu gọn form tạo hoạt động' : undefined}
              aria-expanded={creating}
              aria-controls={creationId}
              onClick={() => setCreating(!creating)}
            >
              {creating ? (
                <X size={17} aria-hidden="true" />
              ) : (
                <Plus size={17} aria-hidden="true" />
              )}
              {creating ? 'Thu gọn' : 'Thêm hoạt động'}
            </button>
          </div>
          <div className="study-creation-body" id={creationId}>
            <header className="study-creation-heading">
              <span className="study-icon-tile">
                <Plus size={19} aria-hidden="true" />
              </span>
              <div>
                <h3 id={creationId + '-title'}>Tạo hoạt động</h3>
                <p>Ghi nhanh việc cần làm hoặc hạn nộp.</p>
              </div>
            </header>
            <TaskForm
              save={async (fields) => {
                const task = await StudyRepository.createTask(fields);
                setGroup(taskStatus(task, today));
                setNotice('Đã thêm hoạt động.');
              }}
            />
          </div>
        </section>
        <section className="study-task-queue" aria-label="Danh sách công việc">
          <p className="study-feedback" role="status">
            {notice}
          </p>
          <div
            className="study-statuses"
            role="group"
            aria-label="Trạng thái công việc"
          >
            {statuses.map(({ id, icon: Icon }) => (
              <button
                type="button"
                key={id}
                data-status={id}
                aria-pressed={group === id}
                onClick={() => setGroup(id)}
              >
                <Icon size={15} aria-hidden="true" />
                <span>{taskStatusLabels[id]}</span>
              </button>
            ))}
          </div>
          {(error || loading) && (
            <p role={error ? 'alert' : 'status'}>
              {error || 'Đang tải công việc…'}
            </p>
          )}
          {target && !selected && !loading && !error && (
            <p role="status">Công việc này không còn tồn tại.</p>
          )}
          {!loading && !error && !grouped.length && (
            <div className="study-empty study-empty-state">
              <span className="study-icon-tile">
                <ClipboardList size={21} aria-hidden="true" />
              </span>
              <strong>{statuses.find(({ id }) => id === group)?.empty}</strong>
              {!tasks.length && (
                <>
                  <p>Thêm công việc đầu tiên để bắt đầu theo dõi tiến độ.</p>
                  <button
                    className="button secondary"
                    type="button"
                    onClick={() => {
                      setCreating(true);
                      requestAnimationFrame(() =>
                        creation.current
                          ?.querySelector<HTMLInputElement>('input')
                          ?.focus(),
                      );
                    }}
                  >
                    Tạo hoạt động
                  </button>
                </>
              )}
            </div>
          )}
          <div className="study-list">
            {ordered.map((task) => (
              <div
                key={task.id}
                hidden={taskStatus(task, today) !== group}
                ref={task.id === openId ? focused : undefined}
                tabIndex={-1}
              >
                <TaskCard
                  task={task}
                  status={taskStatus(task, today)}
                  expanded={openId === task.id}
                  toggle={() => setOpenId(openId === task.id ? null : task.id)}
                  onMove={move}
                  onDelete={() => {
                    setOpenId(null);
                    setNotice('Đã xóa công việc.');
                  }}
                  noteRequest={
                    target?.id === task.id && target.note ? target : null
                  }
                />
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
