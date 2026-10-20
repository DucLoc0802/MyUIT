import type { DemoEvent } from '../demo/fixtures.ts';
import { inferPeriods } from './academic-periods.ts';
export interface ImportedClass {
  confirmation?: {
    state: 'confirmed' | 'retained' | 'imported';
    groups: {
      id: string;
      planId: string;
      planTitle: string;
      parentClassCode: string;
      codes: string[];
    }[];
  };
  importId: string;
  code: string;
  courseCode: string;
  name: string;
  component: 'lecture' | 'practice' | 'other';
  parentClassCode: string | null;
  format: string;
  lecturer: string;
  periods: number[];
  start: string;
  end: string;
  sourceDate: string;
  startDate: string;
  endDate: string;
}
export const WEEKDAYS = [
  'Thứ Hai',
  'Thứ Ba',
  'Thứ Tư',
  'Thứ Năm',
  'Thứ Sáu',
  'Thứ Bảy',
  'Chủ nhật',
];
export function weekdayName(date: string) {
  return WEEKDAYS[(new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7]!;
}
export function shortDate(date: string) {
  return `${date.slice(8, 10)}/${date.slice(5, 7)}`;
}
export function eventCardNote(event: DemoEvent) {
  const source = event.importedClass;
  const renamed =
    source && event.title !== `${source.code} · ${source.name}`.slice(0, 120);
  return `${event.start}–${event.end}${renamed ? ` · Tiêu đề: ${event.title}` : ''}`;
}
export function eventPeriods(event: DemoEvent) {
  const source = event.importedClass;
  // Source clocks and numbers remain authoritative unless the user changed the clock/zone.
  const periods =
    source &&
    event.start === source.start &&
    event.end === source.end &&
    event.timezone === 'Asia/Ho_Chi_Minh'
      ? source.periods
      : inferPeriods(event.start, event.end);
  return periods.length &&
    periods.every(
      (p, i) => p >= 1 && p <= 10 && (!i || p === periods[i - 1]! + 1),
    )
    ? periods
    : [];
}
// Read-only presentation adapter: source identity and actual occurrence edits stay intact.
export function personalClassCardData(event: DemoEvent) {
  const section = event.importedClass ?? {
    code: '',
    name: event.title,
    format: 'manual',
    lecturer: '',
  };
  return {
    section,
    periods: eventPeriods(event),
    location: event.location,
    label: [
      section.code,
      section.name,
      section.format,
      weekdayName(event.date),
      shortDate(event.date),
      event.start + '–' + event.end,
    ]
      .filter(Boolean)
      .join(' · '),
  };
}
