import type {
  calculatePlan,
  SemesterPlan,
  Preferences,
} from './semester-plan.rules.ts';

export interface WorkspaceResponse {
  revision: number;
  plan: SemesterPlan;
  preferences: Preferences;
  calculation: ReturnType<typeof calculatePlan>;
}
