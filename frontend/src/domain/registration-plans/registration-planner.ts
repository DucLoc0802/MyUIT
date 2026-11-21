import {
  annotateSections,
  selectionValidation,
  type GroupMetadata,
} from '../timetable/section-groups.ts';
import type { ConfirmationSummary } from './registration-lifecycle.ts';
export interface PlannerSection extends Partial<GroupMetadata> {
  raw?: Record<string, string>;
  code: string;
  courseCode: string;
  name: string;
  format: string;
  theoryCode: string;
  lecturer: string;
  credits: string;
  semester: string;
  academicYear: string;
  startDate: string;
  endDate: string;
  weekInterval: number;
  scheduleStatus:
    'fixed' | 'lecturer_arranged' | 'unscheduled' | 'needs_review';
  meetings: {
    weekday: number;
    start: string;
    end: string;
    location: string;
    periods: number[];
  }[];
  issues: string[];
  sheet?: string;
  row?: number;
}
export interface PlannerImport {
  // Ephemeral source cells; never treated as a server-owned import identifier.
  localSource?: import('../timetable/timetable-core.ts').TimetableSourceSheet[];
  id: string;
  fileName: string;
  sections: PlannerSection[];
  selectedCodes: string[];
}
export interface PlannerOccurrence {
  meetingIndex?: number;
  id: string;
  code: string;
  date: string;
  start: string;
  end: string;
  location: string;
}
export interface PlannerPreview {
  sectionValidation?: Pick<
    ReturnType<typeof selectionValidation>,
    'valid' | 'issues'
  >;
  occurrences: PlannerOccurrence[];
  conflicts: {
    first: string;
    second: string;
    date: string;
    firstTitle?: string;
    secondTitle?: string;
  }[];
  unresolved: string[];
  missingTheory: { code: string; theoryCode: string }[];
  conflictCheckComplete: boolean;
}
export interface SavedPlan {
  updatedAt?: string;
  confirmationSummary?: ConfirmationSummary;
  id: string;
  title: string;
  confirmed: boolean;
  source?: 'imported';
  importId?: string;
  registeredCodes?: string[];
  sections: {
    id?: string;
    code?: string;
    title: string;
    registered?: boolean;
    date?: string;
    start?: string;
    end?: string;
    location?: string;
  }[];
  validation?: {
    valid: boolean;
    conflicts: PlannerPreview['conflicts'];
    unresolved?: string[];
    reason?: string;
    sectionValidation?: PlannerPreview['sectionValidation'];
  };
}
export function groupCourses(
  sections: PlannerSection[],
  query: string,
  filter: string,
) {
  const term = query.trim().toLocaleLowerCase('vi');
  const groups = new Map<
    string,
    { code: string; name: string; sections: PlannerSection[] }
  >();
  for (const section of sections) {
    if (
      filter !== 'all' &&
      section.format !== filter &&
      section.scheduleStatus !== filter
    )
      continue;
    if (
      term &&
      !`${section.courseCode} ${section.name} ${section.code} ${section.lecturer}`
        .toLocaleLowerCase('vi')
        .includes(term)
    )
      continue;
    const group = groups.get(section.courseCode) ?? {
      code: section.courseCode,
      name: section.name,
      sections: [],
    };
    group.sections.push(section);
    groups.set(section.courseCode, group);
  }
  return [...groups.values()].map((group) => ({
    ...group,
    sections: group.sections.toSorted((a, b) => {
      const pa = a.parentClassCode ?? a.theoryCode ?? a.code,
        pb = b.parentClassCode ?? b.theoryCode ?? b.code;
      return (
        pa.localeCompare(pb) ||
        (a.component === 'practice' ? 1 : 0) -
          (b.component === 'practice' ? 1 : 0) ||
        a.code.localeCompare(b.code)
      );
    }),
  }));
}
function slot(section: PlannerSection) {
  return `${section.courseCode}:${section.component === 'practice' || ['HT1', 'HT2', 'TH'].includes(section.format) ? 'practice' : section.format}`;
}
export function replaceSelection(
  sections: PlannerSection[],
  selected: string[],
  code: string,
) {
  if (selected.includes(code))
    return {
      codes: selected.filter((c) => c !== code),
      removed: [] as string[],
    };
  const next = sections.find((s) => s.code === code);
  if (!next) return { codes: selected, removed: [] as string[] };
  const alternatives = sections
    .filter((s) => selected.includes(s.code) && slot(s) === slot(next))
    .map((s) => s.code);
  const normalized = annotateSections(sections);
  const linked = normalized
    .filter(
      (s) =>
        selected.includes(s.code) &&
        s.component === 'practice' &&
        alternatives.includes(s.parentClassCode ?? s.theoryCode),
    )
    .map((s) => s.code);
  const removed = [...new Set([...alternatives, ...linked])];
  return {
    codes: [...selected.filter((c) => !removed.includes(c)), code],
    removed,
  };
}
export function creditEstimate(sections: PlannerSection[], selected: string[]) {
  const { creditSummary } = selectionValidation(sections, selected);
  return {
    credits: creditSummary.knownCredits,
    unknown: !creditSummary.complete,
  };
}

// Sum source row values only. This is not a verified combined LT/TH course total.
export function selectedSourceCredits(
  sections: PlannerSection[],
  selected: string[],
) {
  const byCode = new Map(sections.map((section) => [section.code, section]));
  let total = 0;
  let unknownClasses = 0;
  for (const code of new Set(selected)) {
    const raw = byCode.get(code)?.credits.trim() ?? '';
    const value = Number(raw.replace(',', '.'));
    if (!raw || !Number.isFinite(value) || value < 0) unknownClasses++;
    else total += value;
  }
  return { total: Number(total.toFixed(10)), unknownClasses };
}
