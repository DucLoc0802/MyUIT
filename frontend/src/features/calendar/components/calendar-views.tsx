'use client';
import { ActivityCalendar } from '@/features/calendar/activity-calendar';
import { MonthCalendar } from '@/features/calendar/month-calendar';
import { PersonalTimetable } from '@/features/calendar/personal-timetable';
import type { CalendarWorkspaceState } from '@/features/calendar/hooks/useCalendarWorkspace';
import { formatDate } from '@/domain/learning-goals/goals';
import { MobileDaySchedule } from '../mobile-day-schedule';
import { useMobileCalendar } from '../hooks/use-mobile-calendar';
type Props = Pick<
  CalendarWorkspaceState,
  | 'tab'
  | 'days'
  | 'date'
  | 'today'
  | 'eventsError'
  | 'activities'
  | 'view'
  | 'selectEvent'
  | 'addActivity'
  | 'teaching'
  | 'outsidePeriods'
  | 'conflictIds'
  | 'createAt'
  | 'setError'
>;
export function CalendarViews({
  tab,
  days,
  date,
  today,
  eventsError,
  activities,
  view,
  selectEvent,
  addActivity,
  teaching,
  outsidePeriods,
  conflictIds,
  createAt,
  setError,
}: Props) {
  const mobile = useMobileCalendar();
  if (view === 'day' && mobile)
    return (
      <MobileDaySchedule
        date={date}
        events={eventsError ? [] : tab === 'teaching' ? teaching : activities}
        conflictIds={conflictIds}
        onSelect={selectEvent}
        onCreate={
          tab === 'teaching'
            ? () => createAt(date, '09:00')
            : () => addActivity(date)
        }
        teaching={tab === 'teaching'}
      />
    );
  return (
    <>
      {tab === 'activity' ? (
        <ActivityCalendar
          days={days}
          date={date}
          today={today}
          events={eventsError ? [] : activities}
          view={view}
          onSelect={selectEvent}
          onCreate={addActivity}
        />
      ) : view !== 'month' ? (
        <PersonalTimetable
          days={days}
          today={today}
          events={
            eventsError
              ? []
              : teaching.filter((e) => !outsidePeriods.includes(e))
          }
          conflictIds={conflictIds}
          onSelect={selectEvent}
          onCreate={createAt}
        />
      ) : (
        <MonthCalendar
          days={days}
          month={date.slice(0, 7)}
          today={today}
          events={eventsError ? [] : teaching}
          conflictIds={conflictIds}
          onSelect={(event) => {
            setError('');
            selectEvent(event);
          }}
          onCreate={(day) => createAt(day, '09:00')}
        />
      )}
      {tab === 'teaching' && outsidePeriods.length > 0 && (
        <section className="activity-agenda">
          <h3>Buổi học ngoài khung tiết</h3>
          <p className="field-help">
            Giữ nguyên giờ thực tế; không quy đổi sang số tiết.
          </p>
          {outsidePeriods.map((e) => (
            <button
              className="activity-entry kind-teaching"
              key={e.id}
              onClick={() => selectEvent(e)}
            >
              <strong>{e.title}</strong>
              <span>
                {formatDate(e.date)} ·{' '}
                {e.allDay ? 'Cả ngày' : `${e.start}–${e.end}`} ·{' '}
                {e.location || 'Chưa có địa điểm'}
              </span>
            </button>
          ))}
        </section>
      )}
    </>
  );
}
