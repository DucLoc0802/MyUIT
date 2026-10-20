# Learning goals rules

The NestJS reference backend enforces these rules with PostgreSQL persistence and owner-scoped validation. Explicit demo mode implements the same interactions in isolated memory. The backend is authoritative for real accounts.

1. A goal belongs to exactly one user. Never accept owner IDs from untrusted forms in production.
2. Goal title is required (1–120 trimmed characters); optional description allows 2,000 characters. End date cannot precede start date. One-day goals are valid.
3. Active/completed/archived are user-selected lifecycle states, not inferred mastery scores. In this UI, completed/archived daily entries are read-only until reopened.
4. One record per goal and local ISO date. A record combines independent `checkedIn`, `note`, and optional integer `rating` 1–10.
5. Checking in twice is idempotent. Removing a check-in must preserve note and self-rating. Saving notes does not implicitly check in.
6. Only past/current dates within the goal period can be edited. Future dates and outside-period dates cannot be checked in or journaled through this UI.
7. Calendar colors include text labels: green = checked in, red = past date not checked in, neutral outlined today = in progress, gray = future/outside period. Today is never a missed day before it ends.
8. Current streak is the consecutive sequence ending today when checked, otherwise ending yesterday. A fully missed day breaks it. Recalculate from authoritative check-in history after every change, including backdating/removal and period edits. Use calendar dates, not elapsed 24-hour intervals.
9. Future/outside-period entries cannot contribute. Total studied days counts unique checked-in dates in range up to today. Remaining days includes today if within range, counts the whole period for future goals, and is zero after end. This is time remaining, not knowledge progress.
10. Notes outside an edited goal period remain retained and viewable; they no longer affect statistics and cannot be modified without extending the range. Goal deletion removes related demo history only after confirmation.
11. Goal-specific monthly calendar opens a compact popover on desktop and fits the mobile viewport. Selecting an available date opens its journal and check-in state. Escape closes overlays.
12. Goals never appear automatically on the general calendar. No percentage learning progress is permitted.
13. Reminder preference produces an in-app dashboard hint for an eligible unchecked goal when the application is open. No browser push, email, timed scheduler or background delivery is implemented.

## Manual completion and reopening

The API retains its existing lowercase `active`, `completed`, `archived` status values. The UI provides a separate outline completion action and an accessible confirmation dialog. Daily check-in never completes a goal. Cancel, Escape and dismiss send no lifecycle mutation. Completion before or after the planned deadline is allowed; passing a deadline alone never changes status.

`PATCH /goals/{id}` with `{"status":"completed"}` changes an owned active goal, records server-controlled `completedAt` as a UTC instant, and persists `reminder:false`. The original planned dates and all daily records remain unchanged. A repeated/concurrent completion returns the same completion timestamp and cannot enable reminders. Clients cannot supply `completedAt`. Archived goals must be explicitly reopened first. Status changes and daily writes lock the same owner-scoped goal row in a transaction, so a daily write either precedes completion or fails with 409 afterward. Both completed and archived daily histories remain read-only.

Completed statistics are derived from retained entries as of the local completion date in the owner's timezone, rather than decaying as days pass. The response's `statistics.asOfDate` identifies that date. The frontend does not repeatedly request a fresh-today summary for this frozen snapshot. Completed cards show the actual completion date instead of remaining days, and retain planned dates, study totals, the completion-time streak, journals and historical calendars. Days after completion have no missed-day implication.

An explicit reopening action confirms `PATCH /goals/{id}` with `{"status":"active"}`. It clears the current-cycle completion timestamp, preserves dates and history, leaves reminders disabled and permits eligible daily writes again. Users can separately opt into reminders. Completing the reopened goal records a new timestamp. This is a lifecycle field, not an immutable completion-event audit log. Archiving a completed goal retains its timestamp; reopening an archived goal clears it.

The additive nullable timestamp migration does not fabricate dates for previously completed records. Those records display an unknown-date label, and duplicate completion does not stamp an invented actual date. Their history remains accessible; explicit reopen/recomplete establishes a new recorded completion. Original status constraints, owner/session/CSRF protection and deletion semantics remain in force.

## Executable evidence

`frontend/src/lib/goals.test.ts` covers consecutive/missed dates, month/year boundaries, incomplete today, backdating/removal, idempotence, independent notes, goal boundaries, ratings and timezone. `frontend/e2e/demo.spec.ts` covers actual browser flows. See the implementation log for executed outcomes.
