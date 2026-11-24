'use client';

import Link from 'next/link';
import { useContext } from 'react';
import { CheckCircle2, ClipboardList } from 'lucide-react';
import {
  datedTasks,
  formatStudyDate,
  studyTaskHref,
} from '@/domain/study/study';
import { useStudyTasks } from '@/features/study-workspace/use-study-records';
import { GlassLocation } from '@/shell/glass-workspace/glass-context';

export function StudyDeadlines({ days }: { days: string[] }) {
  const { rows, error } = useStudyTasks();
  const glass = useContext(GlassLocation);
  const visible = datedTasks(rows).filter((task) =>
    days.includes(task.dueDate),
  );
  if (error) return <p role="alert">Không đọc được hạn từ Công việc.</p>;
  if (!visible.length) return null;
  return (
    <section className="activity-agenda" aria-label="Hạn từ Công việc">
      <h3>Hạn từ Công việc</h3>
      {visible.map((task) => {
        const href = studyTaskHref(task.id);
        const Icon = task.completedAt ? CheckCircle2 : ClipboardList;
        return (
          <Link
            className="activity-entry kind-deadline"
            href={href}
            key={task.id}
            onClick={(event) => {
              if (
                event.metaKey ||
                event.ctrlKey ||
                event.altKey ||
                event.shiftKey
              )
                return;
              if (glass?.launch(href)) event.preventDefault();
            }}
          >
            <strong>
              <Icon size={15} aria-hidden="true" /> {task.title}
            </strong>
            <span>
              {formatStudyDate(task.dueDate)} ·{' '}
              {task.kind === 'deadline' ? 'Deadline' : 'Công việc'}
              {task.completedAt ? ' · Đã hoàn thành' : ''}
            </span>
          </Link>
        );
      })}
    </section>
  );
}
