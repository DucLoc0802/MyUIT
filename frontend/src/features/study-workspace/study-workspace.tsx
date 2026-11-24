'use client';

import { ClipboardList, FolderOpen, NotebookPen, Target } from 'lucide-react';
import {
  useId,
  useContext,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
} from 'react';
import { updateIsSafe } from '@/lib/update-safety';
import {
  GlassLocation,
  useModuleSearchParams,
} from '@/shell/glass-workspace/glass-context';
import { useStudyDate } from '@/shell/time/use-study-date';
import { GoalDetail, GoalsView } from '../learning-goals/goals-view';
import { StudyResources } from '../study-resources/study-resources';
import { TasksView } from './tasks-view';
import { NotebookView } from './notebook-view';
import { useStudyTasks } from './use-study-records';
import './study-workspace.css';
import './study-surfaces.css';

const tabs = [
  { id: 'tasks', label: 'Công việc', Icon: ClipboardList },
  { id: 'goals', label: 'Mục tiêu', Icon: Target },
  { id: 'notebook', label: 'Ghi chú', Icon: NotebookPen },
  { id: 'resources', label: 'Tài liệu', Icon: FolderOpen },
] as const;
type StudyTab = (typeof tabs)[number]['id'];

export function StudyWorkspace() {
  const prefix = useId();
  const search = useModuleSearchParams();
  const queryTask = search.get('task');
  const glass = useContext(GlassLocation);
  const [previousQuery, setPreviousQuery] = useState<string | null>(null);
  const [active, setActive] = useState<StudyTab>(
    () => tabs.find(({ id }) => id === search.get('tab'))?.id ?? 'tasks',
  );
  const [goalId, setGoalId] = useState<string | null>(null);
  const [target, setTarget] = useState<{ id: string; note: boolean } | null>(
    null,
  );
  const today = useStudyDate();
  const tasks = useStudyTasks();
  const tabList = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  if (queryTask !== previousQuery) {
    setPreviousQuery(queryTask);
    if (queryTask) {
      setTarget({ id: queryTask, note: false });
      setActive('tasks');
    }
  }

  function select(tab: StudyTab) {
    if (tab === active) return;
    setActive(tab);
    if (glass) {
      const next = new URLSearchParams(search);
      next.set('tab', tab);
      if (tab !== 'tasks') next.delete('task');
      glass.update(next.toString());
    }
    if (body.current) body.current.scrollTop = 0;
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    let next: StudyTab;
    switch (event.key) {
      case 'Home':
        next = 'tasks';
        break;
      case 'End':
        next = 'resources';
        break;
      case 'ArrowLeft':
      case 'ArrowRight':
        next =
          tabs[
            (tabs.findIndex(({ id }) => id === active) +
              tabs.length +
              (event.key === 'ArrowRight' ? 1 : -1)) %
              tabs.length
          ]!.id;
        break;
      default:
        return;
    }
    event.preventDefault();
    select(next);
    tabList.current
      ?.querySelector<HTMLButtonElement>(`[id="${prefix}-tab-${next}"]`)
      ?.focus();
  }

  function onGoalLink(event: MouseEvent<HTMLElement>) {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    const anchor = (event.target as HTMLElement).closest('a');
    if (!anchor || anchor.target || anchor.download) return;
    const url = new URL(anchor.href);
    if (url.origin !== location.origin) return;
    const match = /^\/goals(?:\/([^/]+))?$/.exec(url.pathname);
    if (!match) return;
    event.preventDefault();
    if (!updateIsSafe('glass-session') && goalId) return;
    setGoalId(match[1] ? decodeURIComponent(match[1]) : null);
    event.currentTarget.focus();
    if (body.current) body.current.scrollTop = 0;
  }

  return (
    <div className="study-workspace">
      <div
        ref={tabList}
        className="study-workspace-tabs"
        role="tablist"
        aria-label="Không gian học tập"
      >
        {tabs.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`${prefix}-tab-${id}`}
            aria-controls={`${prefix}-panel-${id}`}
            aria-selected={active === id}
            tabIndex={active === id ? 0 : -1}
            onClick={() => select(id)}
            onKeyDown={onKeyDown}
          >
            <Icon size={17} aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>
      <div ref={body} className="study-workspace-content">
        {tabs.map(({ id }) => (
          <section
            key={id}
            role="tabpanel"
            id={`${prefix}-panel-${id}`}
            aria-labelledby={`${prefix}-tab-${id}`}
            hidden={active !== id}
            tabIndex={0}
            onClickCapture={id === 'goals' ? onGoalLink : undefined}
          >
            {id === 'tasks' && (
              <TasksView
                tasks={tasks.rows}
                today={today}
                loading={tasks.loading}
                error={tasks.error}
                target={target}
              />
            )}
            {id === 'goals' && (
              <>
                <div hidden={goalId !== null}>
                  <GoalsView />
                </div>
                {goalId && <GoalDetail key={goalId} id={goalId} />}
              </>
            )}
            {id === 'notebook' && (
              <NotebookView
                active={active === id}
                today={today}
                tasks={tasks.rows}
                taskLoading={tasks.loading}
                taskError={tasks.error}
                openTask={(taskId) => {
                  setTarget({ id: taskId, note: true });
                  select('tasks');
                }}
                openGoal={(id) => {
                  if (
                    goalId &&
                    goalId !== id &&
                    !updateIsSafe('glass-session')
                  ) {
                    select('goals');
                    requestAnimationFrame(() =>
                      document.getElementById(`${prefix}-panel-goals`)?.focus(),
                    );
                    return;
                  }
                  setGoalId(id);
                  select('goals');
                  requestAnimationFrame(() =>
                    document.getElementById(`${prefix}-panel-goals`)?.focus(),
                  );
                }}
              />
            )}
            {id === 'resources' && <StudyResources />}
          </section>
        ))}
      </div>
    </div>
  );
}
