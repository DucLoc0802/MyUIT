export interface ConfirmationSummary {
  confirmedGroups: number;
  calendarSeries: number;
  groups: {
    id: string;
    importId: string;
    parentClassCode: string;
    codes: string[];
    active: boolean;
    calendarSeries: number;
    missingSeries?: number;
  }[];
}
export interface LifecycleTarget {
  planId: string;
  kind: 'group' | 'reset' | 'delete';
  groupId?: string;
}
export interface ConfirmationImpact {
  planId: string;
  planTitle: string;
  scope: 'revoke' | 'delete';
  groupId: string | null;
  confirmedGroups: number;
  calendarSeries: number;
  removableSeries: number;
  sharedSeries: number;
  revision: string;
  requiresChoice: boolean;
  groups: {
    id: string;
    parentClassCode: string;
    active: boolean;
    codes: string[];
  }[];
  sections: { code: string; title: string }[];
}
export interface LifecycleResult {
  planDeleted: boolean;
  revokedGroups?: number;
  removedCalendarSeries?: number;
  keptCalendarSeries?: number;
  sharedCalendarSeries?: number;
  alreadyInactive?: boolean;
}
