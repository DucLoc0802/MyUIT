export type EventKind = 'teaching' | 'exam' | 'deadline' | 'personal';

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

export interface CalendarMetadata {
  portalClass?: PortalClass;
  schemaVersion?: 2;
  kind?: EventKind;
  endDate?: string;
  allDay?: boolean;
  course?: string;
  examType?: 'midterm' | 'final' | 'quiz' | 'presentation' | 'other';
  priority?: 'low' | 'normal' | 'high';
  completedAt?: string | null;
  endUnknown?: boolean;
  ics?: {
    sourceId: string;
    uid: string;
    calendar: string;
    revision: number;
    linkedEventIds?: string[];
    userModified?: boolean;
    overrides?: Record<
      string,
      {
        title?: string;
        date?: string;
        start?: string;
        end?: string;
        endDate?: string;
        location?: string;
        description?: string;
        course?: string;
        examType?: CalendarMetadata['examType'];
        priority?: CalendarMetadata['priority'];
        completedAt?: string | null;
        cancelled?: boolean;
        endUnknown?: boolean;
      }
    >;
  };
  recurrenceKey?: string;
}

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

export interface CalendarEvent extends CalendarMetadata {
  importedClass?: ImportedClass;
  id: string;
  title: string;
  date: string;
  start: string;
  end: string;
  location: string;
  category: 'personal' | 'study' | 'meeting' | 'class';
  description?: string;
  seriesId?: string;
  occurrenceDate?: string;
  weekdays?: number[];
  recurrenceEnd?: string | null;
  timezone?: string;
  editOccurrence?: boolean;
  startsAt?: string;
  endsAt?: string;
  modified?: boolean;
}
