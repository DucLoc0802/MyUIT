import { type DailyEntry, type Goal } from '@/domain/learning-goals/goals';
import { type Preferences } from '../../domain/academic/semester-plan.rules.ts';
import type { CalendarEvent } from '../../domain/calendar/calendar-event.types.ts';
export interface LocalWorkspaceProfile {
  id: string;
  email: string;
  displayName: string;
  timezone: string;
  academicProfile: boolean;
}
export interface AppState {
  preferences: Preferences;
  setDemoPreferences: (preferences: Preferences) => void;
  today: string;
  goals: Goal[];
  events: CalendarEvent[];
  cancelledEvents: CalendarEvent[];
  eventsLoading: boolean;
  eventsError: string;
  eventsWarnings: string[];
  eventConflicts: { first: string; second: string }[];
  displayName: string;
  academicProfile: boolean;
  notice: string;
  error: string;
  busy: boolean;
  mode: 'demo' | 'api';
  user: LocalWorkspaceProfile | null;
  notify: (message: string) => void;
  saveGoal: (goal: Goal, statusChanged?: boolean) => Promise<boolean>;
  changeGoalStatus: (
    id: string,
    status: 'active' | 'completed',
  ) => Promise<boolean>;
  deleteGoal: (id: string) => Promise<boolean>;
  updateEntry: (
    id: string,
    date: string,
    update: Partial<Omit<DailyEntry, 'date'>>,
  ) => Promise<boolean>;
  saveEvent: (event: CalendarEvent) => Promise<boolean>;
  deleteEvent: (id: string) => Promise<boolean>;
  saveSettings: (name: string, academic: boolean) => Promise<boolean>;
  resetDemo: () => void;
  reload: () => Promise<void>;
  loadEvents: (from: string, to: string) => Promise<void>;
}
