import type { DemoEvent } from '../demo/fixtures.ts';
import { ACADEMIC_PERIODS } from './academic-periods.ts';
import { eventPeriods } from './personal-timetable.ts';
import { isEvening } from './evening-schedule.ts';

export interface ScheduleRow {
  key: string;
  start: string;
  end: string;
  number?: number;
  label?: string;
}
const gaps: ScheduleRow[] = [
  { key: 'early', start: '00:00', end: '07:30', label: 'Trước giờ học' },
  {
    key: 'morning-break',
    start: '09:55',
    end: '10:05',
    label: 'Giữa buổi sáng',
  },
  { key: 'midday', start: '11:40', end: '13:00', label: 'Giữa ngày' },
  {
    key: 'afternoon-break',
    start: '15:25',
    end: '15:35',
    label: 'Giữa buổi chiều',
  },
  { key: 'late', start: '17:10', end: '18:00', label: 'Cuối chiều' },
  ...ACADEMIC_PERIODS.slice(1).flatMap((period, index) => {
    const previous = ACADEMIC_PERIODS[index]!;
    return period.number !== 4 && period.number !== 6 && period.number !== 9
      ? [
          {
            key: `break-${previous.number}`,
            start: previous.end,
            end: period.start,
            label: 'Giải lao',
          },
        ]
      : [];
  }),
];
const overlaps = (event: DemoEvent, row: Pick<ScheduleRow, 'start' | 'end'>) =>
  event.start < row.end && row.start < event.end;
function touchedPeriods(event: DemoEvent) {
  const source = event.importedClass ? eventPeriods(event) : [];
  return source.length
    ? ACADEMIC_PERIODS.filter((row) => source.includes(row.number))
    : ACADEMIC_PERIODS.filter((row) => overlaps(event, row));
}
// Extra rows appear only for intervals wholly in a break. Other personal cards
// span the touched reference periods and always disclose their actual clocks.
export function scheduleRows(events: DemoEvent[]): ScheduleRow[] {
  const extra = gaps.filter((row) =>
    events.some(
      (event) =>
        !isEvening(event) &&
        !touchedPeriods(event).length &&
        overlaps(event, row),
    ),
  );
  return [
    ...ACADEMIC_PERIODS.map((row) => ({ ...row, key: `period-${row.number}` })),
    ...extra,
  ].toSorted((a, b) => a.start.localeCompare(b.start));
}
export function schedulePlacement(event: DemoEvent, rows: ScheduleRow[]) {
  if (isEvening(event)) return null;
  const periods: number[] = touchedPeriods(event).map((row) => row.number);
  const indexes = rows.flatMap((row, index) =>
    (
      periods.length
        ? row.number !== undefined && periods.includes(row.number)
        : overlaps(event, row)
    )
      ? [index]
      : [],
  );
  return indexes.length ? { first: indexes[0]!, last: indexes.at(-1)! } : null;
}
export function scheduleClusters(events: DemoEvent[], rows: ScheduleRow[]) {
  const placed = events
    .flatMap((event) => {
      const position = schedulePlacement(event, rows);
      return position ? [{ event, ...position }] : [];
    })
    .toSorted(
      (a, b) =>
        a.first - b.first ||
        a.event.start.localeCompare(b.event.start) ||
        a.event.id.localeCompare(b.event.id),
    );
  const clusters: { first: number; last: number; events: DemoEvent[] }[] = [];
  for (const item of placed) {
    let cluster = clusters.at(-1);
    if (!cluster || item.first > cluster.last) {
      cluster = { first: item.first, last: item.last, events: [] };
      clusters.push(cluster);
    }
    cluster.last = Math.max(cluster.last, item.last);
    cluster.events.push(item.event);
  }
  return clusters;
}
