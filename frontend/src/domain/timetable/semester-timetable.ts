import type { CalendarEvent } from '../calendar/calendar-event.types.ts';
import type { PlannerSection } from '../registration-plans/registration-planner.ts';
import { ACADEMIC_PERIODS, inferPeriods } from './academic-periods.ts';

export type SemesterEvent = CalendarEvent & {
  code?: string;
  meetingIndex?: number;
};
export interface SemesterPattern {
  id: string;
  section: PlannerSection;
  weekday: number;
  periods: number[];
  start: string;
  end: string;
  location: string;
  events: SemesterEvent[];
  exception: string;
}
export interface PatternCluster {
  weekday: number;
  first: number;
  last: number;
  patterns: SemesterPattern[];
}
export function periodLabel(periods: number[]) {
  return periods.length
    ? `Tiết ${periods[0]}${periods.length > 1 ? `–${periods.at(-1)}` : ''}`
    : 'Giờ riêng';
}
export function referenceClock(periods: number[]) {
  const first = ACADEMIC_PERIODS.find((p) => p.number === periods[0]);
  const last = ACADEMIC_PERIODS.find((p) => p.number === periods.at(-1));
  return first && last ? `${first.start}–${last.end}` : '';
}
function exceptionFor(weekday: number, periods: number[]) {
  if (weekday === 7) return 'Lịch Chủ nhật';
  if (weekday < 1 || weekday > 6) return 'Chưa rõ thứ học';
  if (!periods.length) return 'Giờ riêng · không khớp bảng tiết';
  if (
    periods.some(
      (p, i) => p < 1 || p > 10 || (i > 0 && p !== periods[i - 1]! + 1),
    )
  )
    return 'Tiết ngoài bảng hoặc không liên tiếp';
  return '';
}
export function semesterPatterns(
  sections: PlannerSection[],
  events: SemesterEvent[],
) {
  const index = new Map<string, SemesterEvent[]>();
  for (const event of events) {
    const code = event.code ?? event.seriesId ?? event.id;
    const items = index.get(code) ?? [];
    items.push(event);
    index.set(code, items);
  }
  const patterns: SemesterPattern[] = [];
  for (const section of sections) {
    if (section.scheduleStatus !== 'fixed') continue;
    const occurrences = index.get(section.code) ?? [];
    if (section.format !== 'manual') {
      section.meetings.forEach((meeting, i) => {
        patterns.push({
          ...meeting,
          id: `${section.code}:${i}`,
          section,
          events: occurrences.filter((e) =>
            e.meetingIndex !== undefined
              ? e.meetingIndex === i
              : new Date(e.date + 'T12:00:00Z').getUTCDay() ===
                  meeting.weekday % 7 &&
                e.start === meeting.start &&
                e.end === meeting.end &&
                e.location === meeting.location,
          ),
          exception: exceptionFor(meeting.weekday, meeting.periods),
        });
      });
      if (!section.meetings.length)
        patterns.push({
          id: section.code,
          section,
          weekday: 0,
          periods: [],
          start: '',
          end: '',
          location: '',
          events: occurrences,
          exception: 'Chưa rõ lịch nguồn',
        });
    } else {
      const groups = new Map<string, SemesterPattern>();
      for (const event of occurrences) {
        const weekday =
          ((new Date(event.date + 'T12:00:00Z').getUTCDay() + 6) % 7) + 1;
        const id = `${section.code}:${weekday}:${event.start}:${event.end}:${event.location}`;
        const periods = inferPeriods(event.start, event.end);
        const group = groups.get(id) ?? {
          id,
          section,
          weekday,
          periods,
          start: event.start,
          end: event.end,
          location: event.location,
          events: [],
          exception: exceptionFor(weekday, periods),
        };
        group.events.push(event);
        groups.set(id, group);
      }
      if (!groups.size)
        patterns.push({
          id: section.code,
          section,
          weekday: 0,
          periods: [],
          start: section.meetings[0]?.start ?? '',
          end: section.meetings[0]?.end ?? '',
          location: '',
          events: [],
          exception: 'Đang chờ lịch chi tiết',
        });
      patterns.push(...groups.values());
    }
  }
  return patterns;
}
// Connected template overlaps share one full-width cell. This does not imply a date conflict.
export function clusterPatterns(patterns: SemesterPattern[]) {
  const clusters: PatternCluster[] = [];
  for (let weekday = 1; weekday <= 6; weekday++) {
    const sorted = patterns
      .filter((p) => !p.exception && p.weekday === weekday)
      .sort(
        (a, b) =>
          a.periods[0]! - b.periods[0]! ||
          a.section.code.localeCompare(b.section.code),
      );
    let cluster: PatternCluster | undefined;
    for (const pattern of sorted) {
      const first = pattern.periods[0]!,
        last = pattern.periods.at(-1)!;
      if (!cluster || first > cluster.last) {
        cluster = { weekday, first, last, patterns: [] };
        clusters.push(cluster);
      }
      cluster.last = Math.max(cluster.last, last);
      cluster.patterns.push(pattern);
    }
  }
  return clusters;
}
// Actual instants over the entire selected semester, independent of template cells.
export function semesterConflictIds(events: SemesterEvent[]) {
  const sorted = events
    .map((event) => ({
      id: event.id,
      start: Date.parse(
        event.startsAt ?? `${event.date}T${event.start}:00+07:00`,
      ),
      end: Date.parse(event.endsAt ?? `${event.date}T${event.end}:00+07:00`),
    }))
    .filter((e) => Number.isFinite(e.start) && e.end > e.start)
    .sort((a, b) => a.start - b.start);
  const conflicts = new Set<string>();
  let active: typeof sorted = [];
  for (const next of sorted) {
    active = active.filter((e) => e.end > next.start);
    for (const prior of active)
      if (prior.id !== next.id) {
        conflicts.add(prior.id);
        conflicts.add(next.id);
      }
    active.push(next);
  }
  return [...conflicts];
}
