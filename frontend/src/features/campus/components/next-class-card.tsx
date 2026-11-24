'use client';
import { MapPin } from 'lucide-react';
import {
  teachingPresentation,
  type TeachingOccurrence,
} from '../campus-teaching.presentation';
export function NextClassCard({
  row,
  now,
  zone,
  primary = true,
  launch,
  focus,
}: {
  row: TeachingOccurrence;
  now: number;
  zone: string;
  primary?: boolean;
  launch: (href: string) => void;
  focus: (room: string) => void;
}) {
  const view = teachingPresentation(row, now, zone, primary);
  return (
    <div
      className="hud-row next-class-card"
      data-state={view.state}
      aria-label={view.status}
    >
      <button
        className="hud-event next-class-event"
        onClick={() =>
          launch(
            `/calendar?date=${row.event.date}&event=${encodeURIComponent(row.event.id)}`,
          )
        }
      >
        <span className="next-class-status">{view.status}</span>
        <span className="next-class-date">{view.dateLabel}</span>
        {view.code && <span className="next-class-code">{view.code}</span>}
        <strong>{view.title}</strong>
        <span className="next-class-time">{view.timeLabel}</span>
      </button>
      {view.location ? (
        <button
          className="hud-locate next-class-location"
          aria-label={`Định vị phòng ${view.location}`}
          onClick={() => focus(view.location!)}
        >
          <MapPin size={16} aria-hidden="true" />
          <span>{view.location}</span>
        </button>
      ) : (
        <span className="next-class-no-room">Chưa có phòng học</span>
      )}
    </div>
  );
}
