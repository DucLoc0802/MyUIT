import type { CalendarEvent } from '../../domain/calendar/calendar-event.types.ts';
import { calendarEventTitle } from '@/features/calendar/calendar-presentation';
import { personalClassCardData } from '@/domain/timetable/personal-timetable';
import { UniversityClassCard } from './university-class-card';
import { TimetableCard } from './timetable-card';
import { PortalClassCard } from './portal-class-card';

const categories = {
  personal: 'Cá nhân',
  study: 'Tự học',
  meeting: 'Cuộc hẹn',
  class: 'Lớp học nhập tay',
};
export function TimetableEventCard({
  event,
  onSelect,
  conflicting = false,
  availablePeriods = 10,
  className = '',
}: {
  event: CalendarEvent;
  onSelect: (event: CalendarEvent) => void;
  conflicting?: boolean;
  availablePeriods?: number;
  className?: string;
}) {
  const actualTime = `${event.start}–${event.end}`;
  if (event.portalClass)
    return (
      <PortalClassCard
        event={event}
        onSelect={onSelect}
        conflicting={conflicting}
        className={className}
      />
    );
  if (event.importedClass) {
    const card = personalClassCardData(event);
    return (
      <UniversityClassCard
        {...card}
        eventId={event.id}
        conflicting={conflicting}
        availablePeriods={availablePeriods}
        className={className}
        note={!card.periods.length ? actualTime : undefined}
        label={`${card.label}${conflicting ? ' · Trùng giờ thực tế' : ''}`}
        onClick={() => onSelect(event)}
      />
    );
  }
  const title = calendarEventTitle(event);
  const label = `${title} · ${event.date} · ${actualTime}${event.location ? ` · ${event.location}` : ''}${conflicting ? ' · Trùng giờ thực tế' : ''}`;
  return (
    <TimetableCard
      variant={event.category === 'class' ? 'manualClass' : 'personal'}
      eventId={event.id}
      label={label}
      title={label}
      conflicting={conflicting}
      compact={availablePeriods < 2}
      className={`personal-event-card ${className}`}
      onClick={() => onSelect(event)}
    >
      <strong className="semester-course-name">{title}</strong>
      <span className="personal-event-time">{actualTime}</span>
      {event.location && (
        <span className="semester-card-detail">{event.location}</span>
      )}
      <span className="semester-card-detail">{categories[event.category]}</span>
    </TimetableCard>
  );
}
