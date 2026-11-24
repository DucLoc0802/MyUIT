'use client';
import type { CalendarWorkspaceState } from '@/features/calendar/hooks/useCalendarWorkspace';
import { formatDate, shiftDate } from '@/domain/learning-goals/goals';
import * as Popover from '@radix-ui/react-popover';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
type Props = Pick<
  CalendarWorkspaceState,
  'setDate' | 'today' | 'navigate' | 'view' | 'start' | 'date' | 'setView'
>;
export function CalendarToolbar({
  setDate,
  today,
  navigate,
  view,
  start,
  date,
  setView,
}: Props) {
  return (
    <>
      <div className="calendar-toolbar winter-surface" data-view={view}>
        <div className="calendar-date-nav">
          <button
            className="button secondary winter-button"
            onClick={() => setDate(today)}
          >
            Hôm nay
          </button>
          <button
            className="icon-button winter-button"
            aria-label="Khoảng thời gian trước"
            onClick={() => navigate(-1)}
          >
            <ChevronLeft size={19} />
          </button>
          <button
            className="icon-button winter-button"
            aria-label="Khoảng thời gian sau"
            onClick={() => navigate(1)}
          >
            <ChevronRight size={19} />
          </button>
          <h2 aria-live="polite">
            {view === 'week'
              ? `${formatDate(start)} – ${formatDate(shiftDate(start, 6), { year: 'numeric' })}`
              : view === 'day'
                ? formatDate(date, {
                    weekday: 'long',
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                  })
                : formatDate(date, {
                    month: 'long',
                    year: 'numeric',
                  })}
          </h2>
          <Popover.Root>
            <Popover.Trigger asChild>
              <button className="button calendar-week-picker winter-button">
                <CalendarDays size={16} />
                {view === 'week' ? 'Chọn tuần' : 'Chọn ngày'}
              </button>
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Content
                className="calendar-week-popover"
                sideOffset={8}
                align="start"
              >
                <label className="calendar-date-picker">
                  Chọn ngày trong tuần
                  <input
                    aria-label="Ngày đang xem"
                    type="date"
                    value={date}
                    onChange={(e) => {
                      if (e.target.value) setDate(e.target.value);
                    }}
                  />
                </label>
                <Popover.Close className="button secondary">Xong</Popover.Close>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
        </div>
        <div className="segmented">
          {(
            [
              { id: 'day', label: 'Ngày' },
              { id: 'week', label: 'Tuần' },
              { id: 'month', label: 'Tháng' },
            ] as const
          ).map((option) => (
            <button
              key={option.id}
              aria-pressed={view === option.id}
              className={`winter-button ${view === option.id ? 'selected' : ''}`}
              onClick={() => setView(option.id)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
