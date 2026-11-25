'use client';
import { useState } from 'react';
import Link from 'next/link';
import {
  Target,
  Flame,
  Check,
  CalendarDays,
  BookOpen,
  Search,
  ArrowUpRight,
  Sparkles,
  Plus,
  Bell,
  Pencil,
  Trash2,
  ArrowLeft,
  Clock3,
  CircleCheck,
  RotateCcw,
} from 'lucide-react';
import { useApp } from '../../shell/app-shell/app-provider';
import {
  type Goal,
  type GoalStatus,
  goalSummary,
  formatDate,
  canEditDate,
  shiftDate,
  dayPresentation,
  completionDate,
} from '@/domain/learning-goals/goals';
import { AddButton, PageHeading, EmptyState, Modal } from '../../components/ui';
import { GoalForm } from './goal-form';
import { GoalCalendar } from './goal-calendar';
import { Journal } from './journal';
import { GuideTrigger } from '../../components/ui/guides/guide-trigger';
const statusLabels = {
  active: 'Đang học',
  completed: 'Đã hoàn thành',
  archived: 'Đã lưu trữ',
};
function GoalMark({ goal }: { goal: Goal }) {
  return (
    <span className={`goal-mark ${goal.color}`}>
      {goal.color === 'blue' ? (
        <Target size={23} />
      ) : goal.color === 'violet' ? (
        <Sparkles size={23} />
      ) : (
        <BookOpen size={23} />
      )}
    </span>
  );
}
export function GoalCard({
  goal,
  onJournal,
  onEdit,
}: {
  goal: Goal;
  onJournal: (date: string) => void;
  onEdit: () => void;
}) {
  const { today, updateEntry, changeGoalStatus, mode, busy, user } = useApp();
  const [lifecycle, setLifecycle] = useState<'completed' | 'active' | null>(
    null,
  );
  const completed = completionDate(goal, user?.timezone);
  const asOf = completed ?? today;
  const stats = goalSummary(goal, today, mode);
  const checked = goal.entries.some((e) => e.date === today && e.checkedIn);
  return (
    <article className={`goal-card accent-${goal.color}`}>
      <div className="goal-card-top">
        <GoalMark goal={goal} />
        <div className="goal-card-tags">
          {goal.reminder && goal.status === 'active' && (
            <span
              title="Có nhắc trong ứng dụng"
              aria-label="Có nhắc trong ứng dụng"
            >
              <Bell size={14} />
            </span>
          )}
          <span
            className={`badge ${goal.status === 'active' || goal.status === 'completed' ? 'brand-badge' : ''}`}
          >
            {statusLabels[goal.status]}
          </span>
          <button
            className="icon-button"
            onClick={onEdit}
            aria-label={`Chỉnh sửa ${goal.title}`}
          >
            <Pencil size={15} />
          </button>
        </div>
      </div>
      <Link href={`/goals/${goal.id}`} className="goal-title">
        <h2>{goal.title}</h2>
        <ArrowUpRight size={17} />
      </Link>
      <p className="goal-description muted">
        {goal.description || 'Chưa có mô tả.'}
      </p>
      <p className="goal-date">
        <CalendarDays size={14} />
        {formatDate(goal.startDate)} —{' '}
        {formatDate(goal.endDate, { year: 'numeric' })}
      </p>
      <div className="goal-stats">
        <div>
          <span>
            <Flame size={15} />
            {goal.completedAt ? 'Chuỗi khi hoàn thành' : 'Chuỗi hiện tại'}
          </span>
          <strong>
            {stats.streak}
            <small> ngày</small>
          </strong>
        </div>
        <div>
          <span>Ngày đã học</span>
          <strong>
            {stats.total}
            <small> ngày</small>
          </strong>
        </div>
        <div>
          <span>{goal.status === 'completed' ? 'Hoàn thành' : 'Còn lại'}</span>
          {goal.status === 'completed' ? (
            <strong className="goal-completed-date">
              {completed ? (
                <time dateTime={goal.completedAt!}>
                  {formatDate(completed, { year: 'numeric' })}
                </time>
              ) : (
                'Chưa ghi nhận ngày'
              )}
            </strong>
          ) : (
            <strong>
              {stats.remaining}
              <small> ngày</small>
            </strong>
          )}
        </div>
      </div>
      <div className="week-strip" aria-label="Lịch học 7 ngày gần nhất">
        {Array.from({ length: 7 }, (_, i) => {
          const date = shiftDate(asOf, i - 6);
          const { state, className, label } = dayPresentation(
            goal,
            date,
            today,
            user?.timezone,
          );
          return (
            <div key={date} className="week-day">
              <span>
                {formatDate(date, {
                  weekday: 'short',
                  day: undefined,
                  month: undefined,
                })}
              </span>
              <button
                className={`week-cell ${className}`}
                onClick={() => onJournal(date)}
                aria-label={`Ghi chú ${formatDate(date)} · ${label}`}
                title={label}
                disabled={state === 'unavailable'}
              >
                {state === 'studied' ? (
                  <Check size={15} />
                ) : (
                  formatDate(date, { day: 'numeric', month: undefined })
                )}
              </button>
            </div>
          );
        })}
      </div>
      <div className="goal-actions">
        <button
          className="button success checkin-button"
          title={
            checked
              ? 'Bỏ điểm danh hôm nay; ghi chú và tự đánh giá được giữ lại'
              : 'Ghi nhận ngày học hôm nay'
          }
          aria-pressed={checked}
          disabled={busy || !canEditDate(goal, today, today)}
          onClick={() => updateEntry(goal.id, today, { checkedIn: !checked })}
        >
          <Check size={16} />
          {checked ? 'Đã học hôm nay' : 'Điểm danh hôm nay'}
        </button>
        <button
          className="icon-button"
          onClick={() => onJournal(today)}
          aria-label={`Ghi chú ${goal.title}`}
          title="Viết ghi chú"
        >
          <BookOpen size={18} />
        </button>
        <GoalCalendar goal={goal} onSelect={onJournal} />
      </div>
      {(goal.status === 'active' || goal.status === 'completed') && (
        <div className="goal-lifecycle-actions">
          <button
            className="button secondary"
            disabled={busy}
            onClick={() =>
              setLifecycle(goal.status === 'completed' ? 'active' : 'completed')
            }
          >
            {goal.status === 'completed' ? (
              <RotateCcw size={16} />
            ) : (
              <CircleCheck size={16} />
            )}
            {goal.status === 'completed'
              ? 'Mở lại mục tiêu'
              : 'Hoàn thành mục tiêu'}
          </button>
        </div>
      )}
      <Modal
        open={lifecycle !== null}
        onOpenChange={(open) => {
          if (!open) setLifecycle(null);
        }}
        title={
          lifecycle === 'active' ? 'Mở lại mục tiêu?' : 'Hoàn thành mục tiêu?'
        }
        description={
          lifecycle === 'active'
            ? 'Mục tiêu sẽ trở lại trạng thái đang học. Lịch sử được giữ lại; nhắc học vẫn tắt cho đến khi bạn bật trong Chỉnh sửa.'
            : 'Bạn xác nhận đã hoàn thành mục tiêu này? Ghi chú và lịch sử học tập của bạn sẽ được giữ lại.'
        }
      >
        <div className="form-actions">
          <button
            className="button secondary"
            disabled={busy}
            onClick={() => setLifecycle(null)}
          >
            Hủy
          </button>
          <button
            className="button primary"
            disabled={busy}
            onClick={async () => {
              if (lifecycle && (await changeGoalStatus(goal.id, lifecycle)))
                setLifecycle(null);
            }}
          >
            {lifecycle === 'active' ? 'Xác nhận mở lại' : 'Xác nhận hoàn thành'}
          </button>
        </div>
      </Modal>
    </article>
  );
}
export function GoalsView() {
  const { goals, today } = useApp();
  const [filter, setFilter] = useState<GoalStatus>('active');
  const [search, setSearch] = useState('');
  const [form, setForm] = useState<Goal | null | undefined>();
  const [journal, setJournal] = useState<{ id: string; date: string } | null>(
    null,
  );
  const active = goals.filter((g) => g.status === 'active');
  const checked = active.filter((g) =>
    g.entries.some((e) => e.date === today && e.checkedIn),
  ).length;
  const visible = goals.filter(
    (g) =>
      g.status === filter &&
      g.title.toLocaleLowerCase('vi').includes(search.toLocaleLowerCase('vi')),
  );
  const selected = goals.find((g) => g.id === journal?.id);
  return (
    <>
      <PageHeading
        eyebrow="THEO DÕI VIỆC HỌC"
        title="Mục tiêu học tập"
        description="Điểm danh, ghi lại điều đã học và xem lại ghi chú của bạn."
        action={
          <div className="guide-actions">
            <GuideTrigger guide="goals" />
            <AddButton onClick={() => setForm(null)}>Tạo mục tiêu</AddButton>
          </div>
        }
      />
      <section className="goals-summary" aria-label="Tóm tắt mục tiêu">
        <div>
          <div className="intro-summary">
            <span>
              <strong>{active.length}</strong> mục tiêu đang học
            </span>
            <span className="intro-divider" />
            <span>
              <Check size={15} />
              <strong>
                {checked}/{active.length}
              </strong>{' '}
              đã điểm danh hôm nay
            </span>
          </div>
        </div>
      </section>
      <div className="section-toolbar">
        <div className="tabs" aria-label="Lọc trạng thái">
          {(['active', 'completed', 'archived'] as const).map((status) => (
            <button
              key={status}
              className={filter === status ? 'selected' : ''}
              aria-pressed={filter === status}
              onClick={() => setFilter(status)}
            >
              {statusLabels[status]}
              <span>{goals.filter((g) => g.status === status).length}</span>
            </button>
          ))}
        </div>
        <label className="search-input">
          <Search size={17} />
          <input
            aria-label="Tìm mục tiêu"
            placeholder="Tìm mục tiêu…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
      </div>
      <div className="goals-grid">
        {visible.map((goal) => (
          <GoalCard
            key={goal.id}
            goal={goal}
            onEdit={() => setForm(goal)}
            onJournal={(date) => setJournal({ id: goal.id, date })}
          />
        ))}
      </div>
      {visible.length === 0 && (
        <EmptyState
          className="empty-state-goals"
          icon={<Target size={26} />}
          title={
            search ? 'Chưa tìm thấy mục tiêu' : 'Chưa có mục tiêu trong mục này'
          }
          description={
            search
              ? 'Thử một từ khóa khác hoặc xóa nội dung tìm kiếm.'
              : 'Mục tiêu của bạn sẽ xuất hiện ở đây khi có trạng thái tương ứng.'
          }
          action={
            !search && filter === 'active' ? (
              <button
                className="button button-goals"
                onClick={() => setForm(null)}
              >
                <Plus size={18} />
                Tạo mục tiêu
              </button>
            ) : undefined
          }
        />
      )}
      {form !== undefined && (
        <GoalForm
          key={form?.id ?? 'new'}
          goal={form}
          onClose={() => setForm(undefined)}
        />
      )}{' '}
      {journal && selected && (
        <Journal
          key={`${journal.id}-${journal.date}`}
          goal={selected}
          date={journal.date}
          onClose={() => setJournal(null)}
        />
      )}
    </>
  );
}
export function GoalDetail({ id }: { id: string }) {
  const { goals, today, deleteGoal, mode, busy } = useApp();
  const goal = goals.find((g) => g.id === id);
  const [edit, setEdit] = useState(false);
  const [journal, setJournal] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  if (!goal)
    return (
      <EmptyState
        icon={<Target size={28} />}
        title="Không tìm thấy mục tiêu"
        description={
          mode === 'demo'
            ? 'Mục tiêu có thể đã bị xóa hoặc không có trong phiên mẫu này.'
            : 'Mục tiêu không tồn tại hoặc không thuộc tài khoản của bạn.'
        }
        action={
          <Link className="button secondary" href="/goals">
            Về danh sách mục tiêu
          </Link>
        }
      />
    );
  const stats = goalSummary(goal, today, mode);
  const entries = goal.entries
    .filter((e) => e.checkedIn || e.note || e.rating !== null)
    .toReversed();
  return (
    <>
      <Link href="/goals" className="back-link">
        <ArrowLeft size={16} /> Tất cả mục tiêu
      </Link>
      <PageHeading
        eyebrow="HÀNH TRÌNH HỌC TẬP"
        title={goal.title}
        description={goal.description}
        action={
          <button className="button secondary" onClick={() => setEdit(true)}>
            <Pencil size={16} />
            Chỉnh sửa
          </button>
        }
      />
      <div className="detail-grid">
        <GoalCard
          goal={goal}
          onEdit={() => setEdit(true)}
          onJournal={setJournal}
        />
        <section className="panel journal-history">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">NHỮNG ĐIỀU ĐÃ HỌC</p>
              <h2>Ghi chú</h2>
            </div>
            <button
              className="button secondary"
              disabled={!canEditDate(goal, today, today)}
              onClick={() => setJournal(today)}
            >
              <Plus size={16} />
              Viết hôm nay
            </button>
          </div>
          {entries.length ? (
            entries.map((entry) => (
              <button
                className="journal-history-entry"
                key={entry.date}
                onClick={() => setJournal(entry.date)}
              >
                <span className="journal-entry-date">
                  {formatDate(entry.date, { year: 'numeric' })}
                  {entry.checkedIn && (
                    <span className="badge green-badge">
                      <Check size={12} />
                      Đã học
                    </span>
                  )}
                  {entry.rating !== null && <span>{entry.rating}/10</span>}
                </span>
                <p>
                  {entry.note ||
                    (entry.checkedIn
                      ? 'Đã điểm danh, chưa có ghi chú.'
                      : 'Đã lưu tự đánh giá, chưa có ghi chú.')}
                </p>
                <span className="text-link">
                  Xem ghi chú <ArrowUpRight size={14} />
                </span>
              </button>
            ))
          ) : (
            <EmptyState
              icon={<BookOpen size={23} />}
              title="Trang đầu tiên đang chờ bạn"
              description="Bạn có thể viết ghi chú mà không cần điểm danh."
            />
          )}
          <div className="history-footer">
            <Clock3 size={16} />
            {stats.total} ngày đã học · {stats.streak} ngày liên tiếp{' '}
            {goal.completedAt ? 'khi hoàn thành' : 'hiện tại'}
          </div>
        </section>
      </div>
      <button
        className="button danger-text delete-goal"
        onClick={() => setConfirm(true)}
      >
        <Trash2 size={15} />{' '}
        {mode === 'demo' ? 'Xóa mục tiêu mẫu' : 'Xóa mục tiêu'}
      </button>
      {edit && <GoalForm goal={goal} onClose={() => setEdit(false)} />}{' '}
      {journal && (
        <Journal
          key={journal}
          goal={goal}
          date={journal}
          onClose={() => setJournal(null)}
        />
      )}
      <Modal
        open={confirm}
        onOpenChange={setConfirm}
        title="Xóa mục tiêu này?"
        description={
          mode === 'demo'
            ? 'Mục tiêu và nhật ký liên quan sẽ bị xóa khỏi phiên mẫu. Bạn có thể khôi phục toàn bộ dữ liệu mẫu trong Cài đặt.'
            : 'Mục tiêu cùng toàn bộ nhật ký và lịch sử điểm danh sẽ bị xóa vĩnh viễn. Thao tác này không thể hoàn tác.'
        }
      >
        <div className="form-actions">
          <button
            className="button secondary"
            onClick={() => setConfirm(false)}
          >
            Hủy
          </button>
          <button
            className="button danger"
            disabled={busy}
            onClick={async () => {
              if (await deleteGoal(goal.id)) setConfirm(false);
            }}
          >
            Xóa mục tiêu
          </button>
        </div>
      </Modal>
    </>
  );
}
