import { Clock3, MapPin } from 'lucide-react';
import type { CalendarEvent } from '../../domain/calendar/calendar-event.types.ts';
import { eventPeriods } from '@/domain/timetable/personal-timetable';
import { periodLabel } from '@/domain/timetable/semester-timetable';
import { TimetableCard } from './timetable-card';

export function PortalClassCard({
  event,
  onSelect,
  conflicting = false,
  className = '',
}: {
  event: CalendarEvent;
  onSelect: (event: CalendarEvent) => void;
  conflicting?: boolean;
  className?: string;
}) {
  const source = event.portalClass!;
  const periods = eventPeriods(event);
  // Only the file's explicit type is presented as source fact on the card.
  // Catalog and recurrence inference remain available in the detail dialog.
  const format = source.evidence === 'explicit' ? source.format : '';
  const meeting = periods.length
    ? periodLabel(periods)
    : `${event.start}–${event.end}`;
  const label = [
    source.code,
    source.name,
    meeting,
    format,
    event.location,
    source.lecturer,
    event.date,
    `${event.start}–${event.end}`,
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <TimetableCard
      variant={source.component === 'practice' ? 'practice' : 'lecture'}
      eventId={event.id}
      sectionCode={source.code}
      className={`portal-class-card ${className}`}
      label={label}
      title={label}
      conflicting={conflicting}
      onClick={() => onSelect(event)}
    >
      <span className="portal-class-code">{source.code}</span>
      <strong className="portal-course-name">{source.name}</strong>
      {['HT1', 'HT2', 'TH'].includes(format) && (
        <span className="portal-format">{format}</span>
      )}
      <span className="portal-meeting">
        <Clock3 size={13} aria-hidden="true" />
        <span>
          {meeting}
          {format ? ` - ${format}` : ''}
        </span>
      </span>
      {event.location && (
        <span className="portal-room">
          <MapPin size={13} aria-hidden="true" />
          <span>{event.location}</span>
        </span>
      )}
      {source.lecturer && (
        <span className="portal-lecturer">{source.lecturer}</span>
      )}
      {conflicting && (
        <small className="semester-conflict-label">Trùng giờ thực tế</small>
      )}
    </TimetableCard>
  );
}
