import { createHash } from 'node:crypto';
import { annotateSections } from './section-groups';
import { sectionOccurrences, type TimetableSection } from './timetable.rules';

export function eventId(
  importId: string,
  code: string,
  date: string,
  meetingIndex: number,
) {
  const bytes = createHash('sha256')
    .update(JSON.stringify([importId, code, date, meetingIndex]))
    .digest()
    .subarray(0, 16);
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = bytes.toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
export interface ImportedClass {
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
export function sourceClassIndex(
  imports: { id: string; selectedCodes: string[]; sections: unknown }[],
  ids: string[],
) {
  const requested = new Set(ids);
  const index = new Map<string, ImportedClass>();
  for (const imported of imports) {
    for (const section of annotateSections(
      imported.sections as TimetableSection[],
    )) {
      if (!imported.selectedCodes.includes(section.code)) continue;
      for (const occurrence of sectionOccurrences(section)) {
        const id = eventId(
          imported.id,
          section.code,
          occurrence.date,
          occurrence.meetingIndex,
        );
        if (!requested.has(id)) continue;
        const meeting = section.meetings[occurrence.meetingIndex]!;
        index.set(id, {
          importId: imported.id,
          code: section.code,
          courseCode: section.courseCode,
          name: section.name,
          component: section.component,
          parentClassCode: section.parentClassCode,
          format: section.format,
          lecturer: section.lecturer,
          periods: meeting.periods,
          start: occurrence.start,
          end: occurrence.end,
          sourceDate: occurrence.date,
          startDate: section.startDate,
          endDate: section.endDate,
        });
      }
    }
  }
  return index;
}
