'use client';
import Link from 'next/link';
import { useState, useEffect, useSyncExternalStore } from 'react';
import {
  ArrowRight,
  CalendarDays,
  Check,
  Flame,
  MapPin,
  BookOpen,
  Target,
  Bell,
  Plus,
} from 'lucide-react';
import { useApp } from '../../shell/app-shell/app-provider';
import { PageHeading, MoreLink, EmptyState } from '../../components/ui';
import { goalSummary, formatDate, canEditDate } from '@/domain/learning-goals/goals';
import { Journal } from '../learning-goals/journal';
import '../academic-planner/semester-planner.css';
import './styles/dashboard.css';
import { dailyEditorial } from '@/features/dashboard/daily-editorial';
import { UpcomingActivities } from './upcoming-activities';
import { WinterMascot } from '../../shell/theme/seasonal-art';
function subscribeClock(callback: () => void) {
  const timer = setInterval(callback, 60000);
  return () => clearInterval(timer);
}
export function Dashboard() {
  const {
    today,
    events,
    goals,
    preferences,
    updateEntry,
    mode,
    loadEvents,
    eventsError,
    eventsLoading,
    busy,
    user,
  } = useApp();
  useEffect(() => {
    if (mode === 'api') loadEvents(today, today).catch(() => {});
  }, [mode, loadEvents, today]);
  const [journal, setJournal] = useState<string | null>(null);
  const minute = useSyncExternalStore(
    subscribeClock,
    () => Math.floor(Date.now() / 60000),
    () => 0,
  );
  const timeNow = minute
    ? new Intl.DateTimeFormat('en-GB', {
        timeZone: user?.timezone ?? 'Asia/Ho_Chi_Minh',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(minute * 60000))
    : '';
  const active = goals.filter((g) => g.status === 'active');
  const selected = goals.find((g) => g.id === journal);
  const schedule = events
    .filter((e) => e.date === today)
    .sort((a, b) => a.start.localeCompare(b.start));
  const reminders = active.filter(
    (g) =>
      preferences.goalReminder &&
      g.reminder &&
      canEditDate(g, today, today) &&
      !g.entries.some((e) => e.date === today && e.checkedIn),
  );
  return (
    <div className="overview-page">
      <div className="overview-hero winter-edge">
        <WinterMascot />
        <PageHeading
          eyebrow={formatDate(today, {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
          })}
          title="Kế hoạch hôm nay là gì?"
          description="Quản lý thời khóa biểu, lập phương án đăng ký học phần, tra cứu môn học và theo dõi kế hoạch học tập."
          action={
            <Link href="/calendar" className="button primary winter-button">
              <CalendarDays size={17} />
              Xem thời gian biểu
            </Link>
          }
        />
        <blockquote className="daily-quote">
          {dailyEditorial(
            new Date(minute ? minute * 60000 : `${today}T00:00:00+07:00`),
          )}
          <footer>-Lời nhắn của DuckLock-</footer>
        </blockquote>
      </div>
      <UpcomingActivities />
      <div className="dashboard-grid">
        <section className="panel winter-surface">
          <div className="panel-heading panel-heading-navy">
            <h2>
              <CalendarDays size={18} className="header-icon" />
              Lịch hôm nay{' '}
              <span className="count-badge count-badge-light" data-empty={schedule.length === 0}>
                {schedule.length}
              </span>
            </h2>
            <MoreLink href="/calendar" light>Xem lịch</MoreLink>
          </div>
          {eventsError ? (
            <div className="live-panel" role="alert">
              <p className="form-error">{eventsError}</p>
              <button
                className="button secondary"
                onClick={() => loadEvents(today, today).catch(() => {})}
              >
                Thử tải lại lịch
              </button>
            </div>
          ) : eventsLoading ? (
            <p className="live-panel" role="status">
              Đang tải lịch hôm nay…
            </p>
          ) : schedule.length ? (
            <div className="schedule-list">
              {schedule.map((event) => (
                <Link key={event.id} href="/calendar" className="schedule-row">
                  <span className="schedule-time">
                    {event.start}
                    <small>{event.end}</small>
                  </span>
                  <span className={`schedule-line ${event.category}`} />
                  <span>
                    <strong>{event.title}</strong>
                    <small>
                      <MapPin size={13} />
                      {event.location || 'Chưa có địa điểm'}
                    </small>
                    <small>
                      {event.category === 'class'
                        ? 'Lớp học'
                        : 'Hoạt động cá nhân'}{' '}
                      ·{' '}
                      {timeNow && event.end <= timeNow
                        ? 'Đã kết thúc'
                        : timeNow && event.start <= timeNow
                          ? 'Đang diễn ra'
                          : 'Sắp tới'}
                    </small>
                  </span>
                  <ArrowRight size={16} />
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<CalendarDays size={25} />}
              title="Hôm nay chưa có hoạt động"
              description="Bạn có thể thêm hoạt động hoặc mở lịch để xem lại cả ngày."
              action={
                <Link href="/calendar" className="button primary">
                  Mở lịch của tôi
                </Link>
              }
            />
          )}
          <div className="panel-bottom">
            <span className="dot blue" />
            {mode === 'demo'
              ? 'Lịch cá nhân · Dữ liệu minh họa'
              : 'Lịch cá nhân đã lưu'}
          </div>
          {preferences.calendarReminder &&
            schedule.some((e) => e.start > timeNow) && (
              <p className="panel-bottom reminder-note">
                Bạn còn lịch sắp tới hôm nay. Nhắc chỉ hiển thị khi mở ứng dụng.
              </p>
            )}
        </section>
        <section className="panel winter-surface">
          <div className="panel-heading panel-heading-goals">
            <h2>
              <Target size={18} className="header-icon" />
              Mục tiêu học tập{' '}
              <span className="count-badge count-badge-light" data-empty={active.length === 0}>
                {active.length}
              </span>
            </h2>
            <MoreLink href="/goals" light>Tất cả</MoreLink>
          </div>
          {active.length ? (
            <div className="dashboard-goals">
              {active.map((goal) => {
                const checked = goal.entries.some(
                  (e) => e.date === today && e.checkedIn,
                );
                const streak = goalSummary(goal, today, mode).streak;
                return (
                  <div key={goal.id} className="dashboard-goal">
                    <div>
                      <Link href={`/goals/${goal.id}`}>
                        <strong>{goal.title}</strong>
                      </Link>
                      <span
                        className="mini-streak"
                        data-inactive={streak === 0 || streak === '—'}
                      >
                        <Flame size={14} />
                        {streak} ngày liên tiếp
                      </span>
                    </div>
                    <button
                      className="icon-button winter-button"
                      onClick={() => setJournal(goal.id)}
                      aria-label={`Ghi chú ${goal.title}`}
                    >
                      <BookOpen size={17} />
                    </button>
                    <button
                      className={`mini-check winter-button ${checked ? 'checked' : ''}`}
                      aria-label={`${checked ? 'Bỏ điểm danh' : 'Điểm danh'} ${goal.title}`}
                      aria-pressed={checked}
                      disabled={busy || !canEditDate(goal, today, today)}
                      onClick={() =>
                        updateEntry(goal.id, today, { checkedIn: !checked })
                      }
                    >
                      <Check size={17} />
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyState
              className="empty-state-goals"
              icon={<Target size={25} />}
              title="Chọn một điều bạn muốn học"
              description="Tạo mục tiêu đầu tiên để bắt đầu hành trình."
              action={
                <Link href="/goals" className="button button-goals">
                  <Plus size={16} />
                  Tạo mục tiêu
                </Link>
              }
            />
          )}
          {reminders.length > 0 && (
            <div className="panel-bottom reminder-note">
              <Bell size={15} />
              {reminders.length} mục tiêu đang chờ bạn điểm danh hôm nay.
            </div>
          )}
          {preferences.deadlineReminder &&
            active.some(
              (g) =>
                g.endDate >= today &&
                Date.parse(g.endDate) - Date.parse(today) <= 3 * 86400000,
            ) && (
              <p className="panel-bottom reminder-note">
                Có mục tiêu đến hạn trong 3 ngày tới. Mở mục tiêu để xem kế
                hoạch của bạn.
              </p>
            )}
        </section>
      </div>
      {selected && journal && (
        <Journal
          goal={selected}
          date={today}
          onClose={() => setJournal(null)}
        />
      )}
    </div>
  );
}
