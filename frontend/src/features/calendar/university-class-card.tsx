'use client';
import { Fragment, type CSSProperties } from 'react';
import { periodLabel } from '@/domain/timetable/semester-timetable';
import { TimetableCard } from './timetable-card';

export interface ClassCardData {
  confirmation?: { state: 'confirmed' | 'retained' | 'imported' };
  code: string;
  name: string;
  format: string;
  component?: string;
  lecturer: string;
}
export function UniversityClassCard({
  section,
  periods,
  location,
  onClick,
  label,
  conflicting = false,
  availablePeriods = 10,
  note,
  className = '',
  style,
  eventId,
}: {
  section: ClassCardData;
  periods: number[];
  location: string;
  onClick: () => void;
  label: string;
  conflicting?: boolean;
  availablePeriods?: number;
  note?: string;
  className?: string;
  style?: CSSProperties;
  eventId?: string;
}) {
  const practice =
    section.component === 'practice' ||
    ['HT1', 'HT2', 'TH'].includes(section.format);
  const compact = availablePeriods < (practice ? 4 : 3);
  return (
    <TimetableCard
      variant={practice ? 'practice' : 'lecture'}
      conflicting={conflicting}
      compact={compact}
      singleLine={availablePeriods < 1.5}
      className={className}
      sectionCode={section.code}
      eventId={eventId}
      onClick={onClick}
      label={label}
      style={style}
      title={`${section.code} · ${section.name}\n${periodLabel(periods)} · ${location || 'Chưa có phòng'}\n${section.lecturer}`}
    >
      <span className="semester-primary-inline" aria-hidden="true">
        {section.code} · {section.name}
      </span>
      <strong className="semester-class-code">
        {section.format === 'manual'
          ? 'Lớp cá nhân'
          : section.code.split('.').map((part, i) => (
              <Fragment key={i}>
                {i > 0 && (
                  <>
                    .<wbr />
                  </>
                )}
                {part}
              </Fragment>
            ))}
      </strong>
      <span className="semester-course-name">{section.name}</span>
      {practice && section.format && (
        <span className="semester-practice-badge semester-card-detail">
          {section.format}
        </span>
      )}
      <span className="semester-periods semester-card-detail">
        {periodLabel(periods)} ·{' '}
        {practice
          ? 'Thực hành'
          : section.format === 'manual'
            ? 'Lớp cá nhân'
            : section.format || 'Chưa rõ hình thức'}
      </span>
      <span className="semester-location semester-card-detail">
        {location || 'Chưa có phòng'}
      </span>
      {section.lecturer && (
        <span className="semester-lecturer semester-card-detail">
          {section.lecturer}
        </span>
      )}
      {note && <small className="semester-card-detail">{note}</small>}
      {conflicting && (
        <small className="semester-conflict-label">Trùng giờ thực tế</small>
      )}
    </TimetableCard>
  );
}
