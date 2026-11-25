'use client';
import * as Popover from '@radix-ui/react-popover';
import * as Dialog from '@radix-ui/react-dialog';
import { useState, useSyncExternalStore, useRef } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Check,
  X,
} from 'lucide-react';
import {
  type Goal,
  dayPresentation,
  shiftDate,
  formatDate,
  completionDate,
} from '@/domain/learning-goals/goals';
import { useApp } from '../../shell/app-shell/app-provider';
const mobileQuery = '(max-width: 760px)';
function subscribeMobile(callback: () => void) {
  const query = window.matchMedia(mobileQuery);
  query.addEventListener('change', callback);
  return () => query.removeEventListener('change', callback);
}
export function GoalCalendar({
  goal,
  onSelect,
}: {
  goal: Goal;
  onSelect: (date: string) => void;
}) {
  const { today, user } = useApp();
  const mobile = useSyncExternalStore(
    subscribeMobile,
    () => window.matchMedia(mobileQuery).matches,
    () => false,
  );
  const [month, setMonth] = useState(
    (completionDate(goal, user?.timezone) ?? today).slice(0, 7) + '-01',
  );
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const first = new Date(`${month}T12:00:00Z`);
  const offset = (first.getUTCDay() + 6) % 7;
  const days = new Date(
    Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0),
  ).getUTCDate();
  function move(amount: number) {
    const next = new Date(`${month}T12:00:00Z`);
    next.setUTCMonth(next.getUTCMonth() + amount);
    setMonth(next.toISOString().slice(0, 10));
  }
  const trigger = (
    <button
      ref={triggerRef}
      onClick={(event) => {
        if (window.matchMedia(mobileQuery).matches) {
          event.preventDefault();
          setOpen(true);
        }
      }}
      className="icon-button"
      aria-label={`Lịch học của ${goal.title}`}
      title="Xem lịch học"
    >
      <CalendarDays size={18} />
    </button>
  );
  const calendar = (
    <>
      <div className="month-navigation">
        <button
          className="icon-button"
          aria-label="Tháng trước"
          onClick={() => move(-1)}
        >
          <ChevronLeft size={18} />
        </button>
        <strong>
          {formatDate(month, {
            month: 'long',
            year: 'numeric',
            day: undefined,
          })}
        </strong>
        <button
          className="icon-button"
          aria-label="Tháng sau"
          onClick={() => move(1)}
        >
          <ChevronRight size={18} />
        </button>
      </div>
      <div className="month-grid">
        {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((day) => (
          <span className="weekday" key={day}>
            {day}
          </span>
        ))}
        {Array.from({ length: offset }, (_, i) => (
          <span key={`blank-${i}`} />
        ))}
        {Array.from({ length: days }, (_, i) => {
          const date = shiftDate(month, i);
          const { state, className, label } = dayPresentation(
            goal,
            date,
            today,
            user?.timezone,
          );
          return (
            <button
              key={date}
              className={`calendar-day ${className} ${date === today ? 'is-today' : ''}`}
              aria-label={`${formatDate(date, { year: 'numeric' })}: ${label}`}
              title={label}
              aria-current={date === today ? 'date' : undefined}
              disabled={state === 'unavailable'}
              onClick={() => {
                setOpen(false);
                onSelect(date);
              }}
            >
              <span>{i + 1}</span>
              {state === 'studied' && <Check size={9} />}
            </button>
          );
        })}
      </div>
      <div className="calendar-legend" aria-label="Chú giải lịch học">
        <span>
          <i className="legend-swatch missed" />
          Chưa điểm danh
        </span>
        <span>
          <i className="legend-swatch studied rating-low">
            <Check size={10} />
          </i>
          Thấp · 1–3
        </span>
        <span>
          <i className="legend-swatch studied rating-medium">
            <Check size={10} />
          </i>
          Trung bình · 4–7
        </span>
        <span>
          <i className="legend-swatch studied rating-high">
            <Check size={10} />
          </i>
          Cao · 8–10
        </span>
        <span>
          <i className="legend-swatch studied rating-unrated">
            <Check size={10} />
          </i>
          Đã điểm danh · Chưa đánh giá
        </span>
        <span>
          <i className="legend-swatch unavailable" />
          Chưa đến ngày / Ngoài thời gian mục tiêu
        </span>
      </div>
      <p className="calendar-footnote">
        Chọn một ngày để xem ghi chú và điểm danh.
      </p>
    </>
  );
  const mobileDialog = (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content
          className="dialog-content mobile-goal-calendar"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            triggerRef.current?.focus();
          }}
        >
          <Dialog.Title className="dialog-title">Lịch học của bạn</Dialog.Title>
          <Dialog.Description className="muted dialog-description">
            {goal.title}
          </Dialog.Description>
          <Dialog.Close
            className="icon-button dialog-close"
            aria-label="Đóng lịch học"
          >
            <X size={18} />
          </Dialog.Close>
          {calendar}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
  return (
    <Popover.Root open={open && !mobile} onOpenChange={setOpen}>
      <Popover.Trigger asChild>{trigger}</Popover.Trigger>
      {mobile ? (
        mobileDialog
      ) : (
        <Popover.Portal>
          <Popover.Content
            sideOffset={9}
            align="end"
            collisionPadding={12}
            className="goal-calendar"
            aria-label={`Lịch học của ${goal.title}`}
          >
            <div className="popover-title">
              <strong>Lịch học của bạn</strong>
              <Popover.Close className="icon-button" aria-label="Đóng lịch học">
                <X size={16} />
              </Popover.Close>
            </div>
            <p className="muted calendar-goal-title">{goal.title}</p>
            {calendar}
          </Popover.Content>
        </Popover.Portal>
      )}
    </Popover.Root>
  );
}
