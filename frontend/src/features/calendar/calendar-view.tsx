'use client';
import { ActivityDialog } from '@/features/calendar/activity-dialog';
import '@/features/calendar/calendar-features.css';
import '@/features/calendar/styles/calendar-workspace.css';
import { IcsImportDialog } from '@/features/calendar/ics-import-dialog';
import { AddButton, PageHeading } from '@/components/ui';
import { useCalendarWorkspace } from '@/features/calendar/hooks/useCalendarWorkspace';
import { CalendarDays, Info } from 'lucide-react';
import Link from 'next/link';
import { StudyDeadlines } from './study-deadlines';
export function CalendarView() {
  const workspace = useCalendarWorkspace();
  const {
    tab,
    openEvent,
    addActivity,
    setTab,
    setIcsOpen,
    mode,
    user,
    icsOpen,
    activeActivity,
    setActivity,
    setRequestedDismissed,
    error,
    selected,
    draft,
    series,
    cancelTarget,
  } = workspace;
  return (
    <div className="calendar-workspace">
      <PageHeading
        eyebrow="SẮP XẾP THỜI GIAN"
        title="Lịch của tôi"
        description="Thời khóa biểu theo tiết UIT và lịch hoạt động theo giờ thực tế."
        action={
          <AddButton
            onClick={() => (tab === 'teaching' ? openEvent() : addActivity())}
          >
            {tab === 'teaching' ? 'Thêm buổi học' : 'Thêm hoạt động'}
          </AddButton>
        }
      />
      <div
        className="segmented calendar-main-tabs"
        role="tablist"
        aria-label="Loại lịch"
      >
        <button
          role="tab"
          aria-selected={tab === 'teaching'}
          className={`winter-button ${tab === 'teaching' ? 'selected' : ''}`}
          onClick={() => setTab('teaching')}
        >
          Thời khóa biểu
        </button>
        <button
          role="tab"
          aria-selected={tab === 'activity'}
          className={`winter-button ${tab === 'activity' ? 'selected' : ''}`}
          onClick={() => setTab('activity')}
        >
          Lịch hoạt động
        </button>
      </div>
      {tab === 'teaching' && (
        <div className="calendar-import-actions">
          <button className="button secondary winter-button" onClick={() => setIcsOpen(true)}>
            Nhập lịch ICS
          </button>
          {mode === 'api' && (
            <Link href="/registration-plans" className="button secondary winter-button" aria-label="Kế hoạch đăng ký và nhập thời khóa biểu">
              <span className="calendar-import-full">Kế hoạch đăng ký & nhập thời khóa biểu</span>
              <span className="calendar-import-compact">Kế hoạch đăng ký</span>
            </Link>
          )}
        </div>
      )}
      <CalendarToolbar {...workspace} />
      <p className="calendar-zone">
        Múi giờ: {user?.timezone ?? 'Asia/Ho_Chi_Minh'} · Sự kiện bắt đầu và kết
        thúc theo giờ thực tế đã lưu.
      </p>
      <CalendarStatus {...workspace} />
      {tab === 'activity' && <StudyDeadlines days={workspace.days} />}
      <CalendarViews {...workspace} />
      {icsOpen && <IcsImportDialog onClose={() => setIcsOpen(false)} />}
      {activeActivity && (
        <ActivityDialog
          key={activeActivity.event.id}
          initial={activeActivity.event}
          existing={activeActivity.existing}
          onClose={() => {
            setActivity(null);
            setRequestedDismissed(true);
          }}
        />
      )}
      <CancelledSessions {...workspace} />
      {error && !selected && !draft && !series && !cancelTarget && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="calendar-bottom">
        <div>
          <span>
            <i className="dot timetable-lecture-dot" />
            Lớp học / LT
          </span>
          <span>
            <i className="dot timetable-practice-dot" />
            Thực hành
          </span>
          <span>
            <i className="dot timetable-personal-dot" />
            Hoạt động cá nhân
          </span>
        </div>
        <p>
          <Info size={14} />
          Mục tiêu học tập có lịch riêng, không hiển thị tại đây.
        </p>
      </div>
      <div className="info-callout">
        <CalendarDays size={19} />
        <span>
          {tab === 'activity'
            ? 'Lịch thi, deadline và hoạt động dùng giờ thực tế. Deadline là mốc đến hạn; hoàn thành không xóa lịch sử.'
            : mode === 'demo'
              ? 'Sự kiện trong bản trải nghiệm chỉ được giữ trong phiên hiện tại.'
              : 'Sự kiện mới chỉ áp dụng cho các ngày đã chọn trong tuần đang xem. Lịch cũ và lớp từ tệp UIT vẫn giữ nguyên.'}
        </span>
      </div>
      <TeachingSessionDetails {...workspace} />
      <TeachingSeriesEditor {...workspace} />
      <CalendarDialogs {...workspace} />
    </div>
  );
}

import { CalendarDialogs } from './components/calendar-dialogs';
import { CalendarStatus } from './components/calendar-status';
import { CalendarToolbar } from './components/calendar-toolbar';
import { CalendarViews } from './components/calendar-views';
import { CancelledSessions } from './components/cancelled-sessions';
import { TeachingSeriesEditor } from './components/teaching-series-editor';
import { TeachingSessionDetails } from './components/teaching-session-details';
