export interface TeachingCourse {
  code: string;
  label: string;
  credits: number | null;
  theory: number | null;
  practice: number | null;
}
export interface TeachingOption {
  id: string;
  label: string;
  complete: boolean;
  courses: TeachingCourse[];
}
export interface TeachingEntry {
  id: string;
  type:
    'course' | 'special' | 'elective_slot' | 'choose_one' | 'graduation_choice';
  code: string | null;
  label: string;
  credits: number | null;
  theory: number | null;
  practice: number | null;
  requirement: string;
  sourceLine: number;
  originalRow: string;
  options: TeachingOption[];
  autoGenerate: boolean;
  reviewIssueIds: string[];
  labelNeedsReview: boolean;
}
export interface TeachingSemester {
  number: number;
  specializationId: string;
  entries: TeachingEntry[];
  statedTotalCredits: number | null;
  reconciliation: string;
  notes: string[];
  reviewIssueIds: string[];
}
export interface TeachingProgram {
  id: string;
  name: string;
  cohort: null;
  status: 'READY_WITH_WARNINGS';
  sourceId: string;
  notes: string[];
  semesters: TeachingSemester[];
}
export interface TeachingDataset {
  version: string;
  status: 'READY_WITH_WARNINGS';
  sourceHashes: { readable: string; review: string };
  counts: Record<string, number>;
  issues: {
    id: string;
    programId: string;
    semester: number | null;
    original: string;
    description: string;
    severity: string;
  }[];
  programs: TeachingProgram[];
}
export interface TeachingSelection {
  programId: string;
  specializationId: string;
  version: string;
  // Stable entry -> personal attempt IDs. No static dataset copies in backups.
  choices: Record<string, string[]>;
}
export interface TeachingOrigin {
  entryId: string;
  version: string;
  sourceId: string;
  semester: number;
  code: string;
  label: string;
  credits: number | null;
  special: boolean;
}
