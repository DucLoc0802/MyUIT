'use client';
import { CourseCodeTools } from '@/features/registration/course-code-tools';
import '@/features/registration/styles/registration-planner.css';
import { EmptyState } from '@/components/ui';
import { useRegistrationWorkspace } from '@/features/registration/hooks/useRegistrationWorkspace';
import { CalendarDays, CircleCheck, Code2 } from 'lucide-react';
import Link from 'next/link';
export function PlansView() {
  const workspace = useRegistrationWorkspace();
  const {
    mode,
    ready,
    error,
    fetchInitial,
    adoptInitial,
    setError,
    setReady,
    busy,
    source,
    imported,
    setToolsOpen,
    toolsOpen,
    codes,
    activePlan,
    setPlanId,
    setTitle,
    title,
    setCodes,
    setDirty,
    notify,
    tab,
    setTab,
    conflictIds,
    dirty,
    setConfirmPlan,
  } = workspace;
  if (mode === 'demo')
    return (
      <EmptyState
        icon={<CalendarDays size={24} />}
        title="Kế hoạch cần tài khoản"
        description="Đăng nhập để nhập tệp và lưu phương án thật."
        action={
          <Link className="button primary" href="/login">
            Đăng nhập
          </Link>
        }
      />
    );
  if (!ready)
    return (
      <div className="registration-planner">
        <h1>Đăng ký học phần</h1>
        {error ? (
          <div role="alert" className="warning-callout">
            {error}
            <button
              className="button secondary"
              onClick={() =>
                void fetchInitial()
                  .then(adoptInitial)
                  .catch((issue) => setError(String(issue)))
              }
            >
              Thử tải lại
            </button>
          </div>
        ) : (
          <p role="status">Đang tải phương án và danh mục lớp…</p>
        )}
        <button className="button secondary" onClick={() => setReady(true)}>
          Mở bản nháp cục bộ để nhập tệp
        </button>
      </div>
    );
  return (
    <div className="registration-planner">
      <RegistrationToolbar {...workspace} />
      <RegistrationSummary {...workspace} />
      <div className="planner-utilities">
        <button
          className="button secondary-blue planner-code-tools"
          disabled={busy || source !== 'imported' || !imported}
          onClick={() => setToolsOpen(true)}
        >
          <Code2 size={17} aria-hidden="true" />
          Mã lớp & Script ĐKHP
        </button>
      </div>
      {toolsOpen && imported && source === 'imported' && (
        <CourseCodeTools
          key={imported.id}
          imported={imported}
          codes={codes}
          onClose={() => setToolsOpen(false)}
          onApply={(next) => {
            if (activePlan?.registeredCodes?.length || activePlan?.confirmed) {
              setPlanId(null);
              setTitle(`${title} (bản sao)`.slice(0, 120));
            }
            setCodes(next);
            setDirty(true);
            notify(
              `Đã áp dụng ${next.length} lớp vào bản nháp; chưa lưu phương án.`,
            );
          }}
        />
      )}
      {error && (
        <div role="alert" className="planner-error">
          {error}
        </div>
      )}
      <div
        className="planner-mobile-tabs"
        role="tablist"
        aria-label="Không gian lập kế hoạch"
      >
        <button
          role="tab"
          aria-selected={tab === 'selection'}
          aria-controls="planner-selection"
          onClick={() => setTab('selection')}
        >
          Chọn lớp ({codes.length})
        </button>
        <button
          role="tab"
          aria-selected={tab === 'calendar'}
          aria-controls="planner-calendar"
          onClick={() => setTab('calendar')}
        >
          Xem lịch{conflictIds.length ? ' · Trùng giờ' : ''}
        </button>
      </div>
      <div className="planner-workspace" data-tab={tab}>
        <CourseSelection {...workspace} />
        <RegistrationTimetable {...workspace} />
      </div>
      <div className="planner-bottom-bar">
        <span>Phương án dự kiến · MyUIT không đăng ký học phần thay bạn.</span>
        {activePlan && (
          <button
            className="button primary"
            disabled={busy || dirty}
            onClick={() => {
              setConfirmPlan(activePlan);
            }}
          >
            <CircleCheck size={17} aria-hidden="true" />
            Xác nhận lớp đã đăng ký
          </button>
        )}
      </div>
      <RegistrationStatus {...workspace} />
      <RegistrationDialogs {...workspace} />
    </div>
  );
}

import { CourseSelection } from './components/course-selection';
import { RegistrationDialogs } from './components/registration-dialogs';
import { RegistrationStatus } from './components/registration-status';
import { RegistrationSummary } from './components/registration-summary';
import { RegistrationTimetable } from './components/registration-timetable';
import { RegistrationToolbar } from './components/registration-toolbar';
