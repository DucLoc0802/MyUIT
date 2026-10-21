import {
  sectionOccurrences,
  type TimetableSourceSheet,
} from '../../../backend/src/timetable/timetable-core.ts';
import type { PlannerImport, PlannerPreview } from './registration-planner.ts';
import { selectionValidation } from './section-groups.ts';

export interface LocalTimetableImport extends PlannerImport {
  localSource: TimetableSourceSheet[];
}
export interface ImportTimings {
  fileReadMs: number;
  workerStartupMs: number;
  workbookMs: number;
  normalizationMs: number;
  totalMs: number;
}
export type ImportWorkerRequest = { type: 'PARSE'; buffer: ArrayBuffer };
export type ImportWorkerResponse =
  | { type: 'READY' }
  | {
      type: 'SUCCESS';
      sheets: TimetableSourceSheet[];
      sections: PlannerImport['sections'];
      timings: Pick<ImportTimings, 'workbookMs' | 'normalizationMs'>;
    }
  | { type: 'ERROR'; message: string };

// This previews conflicts between selected source classes only. The server also checks personal events.
export function localImportPreview(
  imported: PlannerImport,
  codes: string[],
): PlannerPreview {
  const requested = new Set(codes);
  const sections = imported.sections.filter((section) =>
    requested.has(section.code),
  );
  const occurrences = sections.flatMap((section) =>
    sectionOccurrences(section).map((occurrence) => ({
      ...occurrence,
      id: `${imported.id}:${occurrence.code}:${occurrence.date}:${occurrence.meetingIndex}`,
    })),
  );
  if (occurrences.length > 1500)
    throw new Error('Chọn ít lớp hơn; tối đa 1.500 buổi mỗi lần.');
  const sorted = occurrences.toSorted(
    (a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start),
  );
  const conflicts: PlannerPreview['conflicts'] = [];
  for (let i = 0; i < sorted.length; i++) {
    const first = sorted[i]!;
    for (let j = i + 1; j < sorted.length; j++) {
      const second = sorted[j]!;
      if (second.date !== first.date || second.start >= first.end) break;
      if (first.start < second.end)
        conflicts.push({
          first: first.id,
          second: second.id,
          date: first.date,
          firstTitle: first.code,
          secondTitle: second.code,
        });
    }
  }
  return {
    occurrences,
    conflicts,
    unresolved: sections
      .filter((section) => section.scheduleStatus !== 'fixed')
      .map((section) => section.code),
    missingTheory: sections
      .filter(
        (section) =>
          section.theoryCode &&
          !requested.has(section.theoryCode) &&
          !imported.selectedCodes.includes(section.theoryCode),
      )
      .map((section) => ({
        code: section.code,
        theoryCode: section.theoryCode,
      })),
    sectionValidation: selectionValidation(imported.sections, codes),
    conflictCheckComplete: false,
  };
}
