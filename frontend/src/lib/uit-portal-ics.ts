import ICAL from 'ical.js';
import type { LocalEvent } from './local-db/types.ts';
import { parseClassCode } from '../domain/timetable/section-groups.ts';

export interface PortalClass {
  code: string;
  courseCode: string;
  name: string;
  lecturer: string;
  periods: number[];
  format: string;
  component: 'lecture' | 'practice' | 'other';
  evidence: 'explicit' | 'catalog' | 'paired-recurrence' | 'unknown';
  interval: number;
  sourceStart: string;
  sourceEnd: string;
}
export interface PortalCatalogEntry {
  code: string;
  courseCode: string;
  format: string;
}
const text = (c: ICAL.Component, key: string) =>
  String(c.getFirstPropertyValue(key) ?? '');
export function portalClassMetadata(
  calendar: string,
  start: string,
  end: string,
): PortalClass | undefined {
  try {
    const root = new ICAL.Component(ICAL.parse(calendar));
    const master = root
      .getAllSubcomponents('vevent')
      .find((c) => !c.hasProperty('recurrence-id'));
    if (!master) return;
    const description = text(master, 'description');
    const code = /^Mã lớp:\s*([A-Z0-9.]+)\s*$/im.exec(description)?.[1];
    const course = /^Môn:\s*([A-Z][A-Z0-9]*)\s*-\s*(.+)$/im.exec(description);
    if (!code || !course || !parseClassCode(code, course[1]!)) return;
    // Older imports omitted PRODID. Portal UID + matching structured fields
    // still identify those records without reclassifying arbitrary ICS titles.
    if (
      !/UIT Portal/i.test(text(root, 'prodid')) &&
      !/@portal\.uit\.edu\.vn$/i.test(text(master, 'uid'))
    )
      return;
    const range = /^Tiết\s+(\d+)(?:\s*[-–]\s*(\d+))?\s*$/im.exec(description);
    const first = Number(range?.[1]),
      last = Number(range?.[2] ?? range?.[1]);
    const periods =
      first >= 1 && last <= 10 && first <= last && !(first <= 5 && last >= 6)
        ? Array.from({ length: last - first + 1 }, (_, i) => first + i)
        : [];
    const explicit =
      text(master, 'x-uit-class-type') ||
      text(master, 'x-uit-htgd') ||
      /^(?:HTGD|Hình thức):\s*(LT|TH|HT1|HT2)\s*$/im.exec(description)?.[1] ||
      '';
    const format = ['LT', 'TH', 'HT1', 'HT2'].includes(explicit.toUpperCase())
      ? explicit.toUpperCase()
      : '';
    const rule = master.getFirstPropertyValue('rrule') as ICAL.Recur | null;
    return {
      code,
      courseCode: course[1]!,
      name: course[2]!.trim(),
      lecturer: /^GV:\s*(.+)$/im.exec(description)?.[1]?.trim() ?? '',
      periods,
      format,
      component: format === 'LT' ? 'lecture' : format ? 'practice' : 'other',
      evidence: format ? 'explicit' : 'unknown',
      interval: rule?.freq === 'WEEKLY' ? rule.interval : 0,
      sourceStart: start,
      sourceEnd: end,
    };
  } catch {
    return;
  }
}

// Pure read-time normalization: IDs, dates, overrides, links and timestamps stay intact.
export function normalizePortalClasses(
  events: LocalEvent[],
  catalog: PortalCatalogEntry[] = [],
) {
  const identified = events.map((event) =>
    event.ics
      ? portalClassMetadata(event.ics.calendar, event.start, event.end)
      : undefined,
  );
  return events.map((event, index): LocalEvent => {
    const source = identified[index];
    if (!source) return event;
    let metadata = { ...source };
    if (metadata.evidence !== 'explicit') {
      const formats = [
        ...new Set(
          catalog
            .filter(
              (s) =>
                s.code === source.code && s.courseCode === source.courseCode,
            )
            .map((s) => s.format),
        ),
      ];
      if (
        formats.length === 1 &&
        ['LT', 'TH', 'HT1', 'HT2'].includes(formats[0]!)
      ) {
        metadata = {
          ...metadata,
          format: formats[0]!,
          component: formats[0] === 'LT' ? 'lecture' : 'practice',
          evidence: 'catalog',
        };
      } else if (!formats.length) {
        const parsed = parseClassCode(source.code, source.courseCode)!;
        const pair = identified.find(
          (other) =>
            other &&
            other.courseCode === source.courseCode &&
            (parsed.practiceSuffix
              ? other.code === parsed.parentClassCode &&
                other.interval === 1 &&
                source.interval === 2
              : parseClassCode(other.code, other.courseCode)
                  ?.parentClassCode === source.code &&
                other.code !== source.code &&
                other.interval === 2 &&
                source.interval === 1),
        );
        if (pair)
          metadata = {
            ...metadata,
            component: parsed.practiceSuffix ? 'practice' : 'lecture',
            format: parsed.practiceSuffix ? 'TH (suy luận)' : 'LT (suy luận)',
            evidence: 'paired-recurrence',
          };
      }
    }
    return {
      ...event,
      kind: 'teaching',
      category: 'class',
      course: event.course || source.courseCode,
      portalClass: metadata,
    };
  });
}
