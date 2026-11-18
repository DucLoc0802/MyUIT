export interface TimeInterval {
  id: string;
  start: string;
  end: string;
}
export const minutes = (time: string) =>
  Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5)) + Number(time.slice(6,8) || 0) / 60;
// Presentation only: half-open wall-time intervals are arranged into lanes.
// Recurrence expansion and authoritative conflict validation stay on the API.
export function arrangeIntervals<T extends TimeInterval>(events: T[]) {
  const sorted = events.toSorted(
    (a, b) =>
      minutes(a.start) - minutes(b.start) ||
      minutes(b.end) - minutes(a.end) ||
      a.id.localeCompare(b.id),
  );
  const result: { event: T; lane: number; lanes: number }[] = [];
  let group: typeof result = [];
  let ends: number[] = [];
  let groupEnd = -1;
  const flush = () => {
    for (const item of group) item.lanes = ends.length;
    result.push(...group);
    group = [];
    ends = [];
  };
  for (const event of sorted) {
    const start = minutes(event.start),
      end = minutes(event.end);
    if (start >= groupEnd) {
      flush();
      groupEnd = -1;
    }
    let lane = ends.findIndex((value) => value <= start);
    if (lane < 0) lane = ends.length;
    ends[lane] = end;
    group.push({ event, lane, lanes: 1 });
    groupEnd = Math.max(groupEnd, end);
  }
  flush();
  return result;
}
