import type { CSSProperties, ReactNode } from 'react';
import '../../components/ui/academic-timetable.css';

export function TimetableCard({
  variant,
  children,
  label,
  title,
  onClick,
  conflicting = false,
  compact = false,
  singleLine = false,
  className = '',
  style,
  sectionCode,
  eventId,
}: {
  variant: 'lecture' | 'practice' | 'personal' | 'manualClass';
  children: ReactNode;
  label: string;
  title: string;
  onClick: () => void;
  conflicting?: boolean;
  compact?: boolean;
  singleLine?: boolean;
  className?: string;
  style?: CSSProperties;
  sectionCode?: string;
  eventId?: string;
}) {
  return (
    <button
      type="button"
      className={`semester-block semester-${variant}${conflicting ? ' conflicting' : ''}${compact ? ' semester-compact' : ''}${singleLine ? ' semester-single-line' : ''} ${className}`}
      data-section={sectionCode}
      data-event-id={eventId}
      onClick={onClick}
      aria-label={label}
      title={title}
      style={style}
    >
      {children}
    </button>
  );
}
