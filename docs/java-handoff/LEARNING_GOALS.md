# Learning Goals handoff

## 1. Purpose

Persist self-directed goals and independent daily check-in/journal records. No generated roadmap or mastery percentage.

## 2. User stories

Create/edit/status/delete a personal goal; mark/remove today or a past study day; write notes and optional ratings; inspect monthly history and current streak.

## 3. Business rules

`docs/business-rules/LEARNING_GOALS_RULES.md` is authoritative: unique local dates, independent notes/check-ins, yesterday grace, no future/outside-period contribution, no goal/calendar coupling. Inactive goals are read-only until reopened. Range edits retain history.

## 4. Entities

LearningGoal with owner/title/description/startDate/endDate/status/reminder/color/timestamps and nullable `completedAt` TIMESTAMPTZ. GoalDailyEntry with goal/date/checkedIn/note/nullable rating. Preserve lowercase lifecycle wire values; do not migrate them to uppercase API values.

## 5. Relationships

User 1:N goal, goal 1:N daily entry. Unique `(goalId,date)`; FK cascade only on goal deletion. PostgreSQL DATE for calendar dates, TIMESTAMPTZ for audit timestamps. Additional SQL CHECK constraints are in migrations.

## 6. Endpoints

GET/POST `/api/v1/goals`; GET/PATCH/DELETE `/goals/{id}`; GET `/goals/{id}/entries?from=YYYY-MM-DD&to=YYYY-MM-DD`; PUT/DELETE `/goals/{id}/checkins/{date}`; PATCH `/goals/{id}/journal/{date}`.

## 7. Request examples

Create `{"title":"Học Java","startDate":"2026-10-01","endDate":"2026-12-31","reminder":true,"color":"blue"}`. Journal `{"note":"Đã thực hành REST controller","rating":8}`. Check-in PUT has no body. `rating:null` clears the rating; an empty note clears text.

## 8. Response examples

Check-in/journal: `{"date":"2026-10-17","checkedIn":true,"note":"Đã thực hành REST controller","rating":8}`. Goal responses include entries and server-derived `statistics:{asOfDate,currentStreak,totalStudyDays,remainingDays}`. List returns an array ordered by createdAt descending/id descending, with optional status filter. This small personal app currently returns full goal histories; pagination is a documented future scaling task.

Goal responses also require `completedAt`, a UTC RFC3339 timestamp or null. Complete through the existing PATCH with `{"status":"completed"}`; reopen with `{"status":"active"}`. Only active goals can newly complete, while repeating completion on an already-completed goal is idempotent and preserves the timestamp. Completion forces reminders off and leaves planned dates/entries unchanged. Reopening clears this cycle's timestamp, keeps history and does not automatically enable reminders. An explicit reminder preference can be set separately. Archived-to-completed requests return 409 until the goal is reopened. Historical completed rows may have null timestamps; do not fabricate their actual dates on retry. No extra completion endpoint or client timestamp field exists.

Derive completed statistics as of the completion instant converted to the owner's local date. Keep history authoritative and expose that date through `statistics.asOfDate`; show a completion-time streak rather than a current-today streak. Serialize lifecycle/range updates and daily writes using the same owner-scoped row lock/transaction. After completion, all check-in/journal mutations return 409. If a daily write races with completion, it either commits first and is included, or observes completion and fails. Apply an additive nullable column in the separate Java/Flyway database; the Nest reference uses migration `20261018070000_goal_completion`. Never rewrite the existing Prisma migrations or share their database with Flyway.

## 9. Validation

Title 1–120 trimmed chars; description <=2,000; start<=end; exact ISO date-only; statuses active/completed/archived; colors blue/violet/amber. Notes <=10,000; nullable integer rating 1–10. History query requires ordered inclusive range <=366 days. Daily writes require an active goal and valid nonfuture local date in range. Empty journal patches are rejected.

## 10. Errors

401 absent session, 403 CSRF, 404 missing/cross-owner goal, 409 inactive goal, 422 invalid date/payload. Goal DELETE 204 then repeat DELETE 404. Check-in PUT/DELETE repeatedly return 200 with the same daily state.

## 11. Security

Every lookup includes owner ID derived from session. Resource UUIDs are not authorization. Do not accept ownership/computed-statistics fields. Use atomic upserts touching only submitted fields; concurrent check-in must not overwrite notes.

## 12. Edge cases

One-day goals; local midnight; month/year/leap boundaries; backdating gaps; check-in removal preserving notes; history outside edited period; deleting cascaded entries. Remaining days includes today; it is not learning progress.

## 13. Tests

Server `rules.test.ts`, web `goals.test.ts`, PostgreSQL integration and browser flows verify the above. `contracts/fixtures/streaks.json` supplies nine language-independent expected calculations that the server unit tests execute; reuse them directly in the owner's Java tests. Reuse HTTP acceptance sequences with cookie/CSRF handling against Java, including duplicate/concurrent requests and ownership.

## 14. Decisions

History is authoritative; no redundant streak-only counter. One daily record keeps notes/check-ins related without conflating them. Server owns validation and statistics; browser calculations provide immediate demo display only.

## 15. Acceptance

Replicate status/error/duplicate semantics and independent field writes, not NestJS classes. Keep Java's Flyway database separate from the Prisma-managed reference database. No Java implementation is supplied.
