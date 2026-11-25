import type { PlanAttempt } from '../domain/academic/semester-plan.rules.ts';
import type { CalendarMetadata } from '../domain/calendar/calendar-model.ts';
import type { DailyEntry, GoalStatus } from '../domain/learning-goals/goals.ts';
import type { PlannerSection, SavedPlan } from '../domain/registration-plans/registration-planner.ts';
import type { TimetableSourceSheet } from '../domain/timetable/timetable-core.ts';

export interface LocalProfile {
  referenceSelection?: import('../domain/curricula/curriculum.rules.ts').CurriculumSelectionInput & {
    curriculumId: string;
  };
  referenceRevision?: number;
  academicSelection?: import('../domain/academic/academic.rules.ts').ProfileSelection;
  referenceCurriculumId?: string | null;
  referenceSpecializationId?: string | null;
  id: 'current';
  displayName: string;
  timezone: string;
  curriculumId: string | null;
  specializationId: string | null;
  curriculumVersionId: string | null;
  academicCohort: string | null;
  seminarCourseCodes: string[];
  createdAt: string;
  updatedAt: string;
}

export interface LocalPreferences {
  id: 'settings';
  reducedMotion: boolean;
  appearance: 'light' | 'dark' | 'system';
  sidebarCollapsed: boolean;
  calendarDensity: 'comfortable' | 'compact';
  eveningSlotsVisible: boolean;
  calendarReminder?: boolean;
  goalReminder?: boolean;
  deadlineReminder?: boolean;
  updatedAt: string;
}

export interface LocalAcademicPlan {
  teaching?: import('../domain/academic/teaching-plan.types.ts').TeachingSelection;
  id: 'default';
  legacyRecords?: {
    id: string;
    courseCode: string;
    courseName: string;
    credits: string;
    grade: string | null;
    semester: string;
  }[];
  attempts: PlanAttempt[];
  semesterCount?: number;
  target?: number | null;
  version?: 1;
  revision?: number;
  updatedAt: string;
}

export interface LocalRegistrationPlan {
  id: string;
  title?: string;
  name?: string;
  term?: string;
  year?: number;
  source?: 'imported' | 'events';
  importId?: string;
  selectedCodes: string[];
  registeredCodes?: string[];
  status?: 'draft' | 'confirmed';
  confirmed?: boolean;
  confirmedAt?: string | null;
  sections?: SavedPlan['sections'];
  confirmationSummary?: SavedPlan['confirmationSummary'];
  validation?: unknown;
  createdAt: string;
  updatedAt: string;
}

export interface LocalTimetableImport {
  kind?: 'ics';
  warnings?: string[];
  id: string;
  fileName: string;
  filename?: string;
  semester?: string;
  academicYear?: string;
  importedAt: string;
  sheets?: unknown[];
  sections: PlannerSection[];
  availableCodes?: string[];
  localSource?: TimetableSourceSheet[];
}

export interface LocalEvent extends CalendarMetadata {
  id: string;
  title: string;
  date: string;
  start: string;
  end: string;
  location: string;
  category: 'personal' | 'study' | 'meeting' | 'class' | 'academic';
  description?: string;
  seriesId?: string;
  occurrenceDate?: string;
  weekdays?: number[];
  recurrenceEnd?: string | null;
  exceptions?: {
    date: string;
    cancelled?: boolean;
    title?: string;
    start?: string;
    end?: string;
    location?: string;
  }[];
  importedClass?: Partial<import('../domain/timetable/personal-timetable').ImportedClass> & {
    code: string;
    room?: string;
  };
  registrationPlanId?: string | null;
  registrationPlanIds?: string[];
  timezone?: string;
  updatedAt?: string;
}

export interface LocalGoal {
  id: string;
  title: string;
  description: string;
  startDate: string;
  endDate: string;
  status: GoalStatus;
  completedAt?: string | null;
  reminder: boolean;
  color: 'blue' | 'violet' | 'amber';
  entries: DailyEntry[];
  currentStreak?: number;
  bestStreak?: number;
  totalDays?: number;
  statistics?: {
    asOfDate: string;
    currentStreak: number;
    totalStudyDays: number;
    remainingDays: number;
  };
  createdAt?: string;
  updatedAt: string;
}

export type StoreName =
  | 'profile'
  | 'preferences'
  | 'academic_plans'
  | 'registration_plans'
  | 'timetable_imports'
  | 'events'
  | 'goals'
  | 'study_tasks'
  | 'study_notes';
