# Implemented logical database design

## Consolidated v1 update — 2026-10-19

The owner consolidated request supersedes historical phase gates and blanket simulation refusal. Personal semester plans, explicit actual/expected final grades, conditional outcomes, owner-rule DTBHK/DTBC/DTBCTL simulations, persisted real in-app switches, portable personal exports and password-confirmed transactional data deletion are implemented. Existing raw records remain untouched and excluded from simulation until deliberately re-entered. Shared catalog/registration/Calendar/goals retain their independent identities. PersonalWorkspace is an additive owned JSON table with revision-checked writes and an empty monotonic tombstone after deletion. No current official UIT policy certification, automatic restore, background notifications or Java implementation is claimed. See [current semester planning and data rules](../business-rules/V1_SEMESTER_PLANNING_AND_DATA.md) for schemas, precise integer arithmetic, limits, privacy, ingestion, deletion and Java reproduction. Actual execution results are in the implementation log.

Authoritative physical schema: `backend/prisma/schema.prisma` plus versioned SQL migrations. PostgreSQL only; the reference uses Prisma 6. Future Java/Flyway uses a separate development database.

```mermaid
erDiagram
  User ||--o{ Session : authenticates
  User ||--o{ LearningGoal : owns
  LearningGoal ||--o{ GoalDailyEntry : records
  User ||--o{ CalendarEvent : owns
  CalendarEvent ||--o{ EventRecurrenceException : overrides
  User ||--o{ StudentCourseRecord : enters
  User ||--o{ RegistrationPlan : prepares
  User ||--o{ TimetableImport : imports
```

## Identity

User: application-generated UUID PK, unique normalized email VARCHAR(254), nonblank display name VARCHAR(60), standard password hash, IANA timezone, nullable unverified academic-profile JSON, TIMESTAMPTZ createdAt. Session: SHA-256 token hash CHAR(64) PK, random CSRF token CHAR(64), user UUID FK, TIMESTAMPTZ expiry; indexes on user and expiry. Never store the bearer cookie token or plaintext password.

## Learning goals

LearningGoal: UUID/owner FK, title VARCHAR(120), optional/default-empty description, DATE start/end, constrained status/color, reminder boolean, created/updated TIMESTAMPTZ. Index `(ownerId,status,createdAt,id)`. SQL checks enforce ordered dates, nonblank bounded title, description <=2,000 and valid status/color.

Migration `20261018070000_goal_completion` adds nullable TIMESTAMPTZ(3) `completedAt`; preexisting unknown completion dates remain null. The server sets it only on explicit active-to-completed transition, preserves it on repeated completion, disables reminders and clears it on reopening. Planned dates and daily rows are untouched. Lifecycle/range and daily mutations serialize on the same owner-scoped goal row lock. Completed statistics use the local completion date as their as-of date. No redundant streak counter or completion-event log was added.

GoalDailyEntry: UUID, goal FK, DATE date, checkedIn boolean, note, nullable integer rating. Unique `(goalId,date)` supports atomic independent upserts. SQL checks rating 1–10 when present and note <=10,000. Goal deletion cascades entries; check-in removal updates only checkedIn. Cross-row period/nonfuture-local-date restrictions are service validation. Period edits retain history; statistics exclude newly out-of-range entries. No redundant streak counter.

## Calendar

CalendarEvent: UUID, owner FK, title/category, DATE anchor, CHAR(5) start/end wall times, stored timezone, location/description, integer ISO weekdays array, nullable DATE recurrenceEnd. Index owner/date. SQL enforces valid HH:mm and start<end, category, allowed weekdays, and the relationship between weekly recurrence and an explicit end within 730 days. The third migration closes PostgreSQL CHECK's null-result loophole by explicitly requiring recurrenceEnd for nonempty weekdays.

EventRecurrenceException: UUID, event FK, DATE occurrence date, cancellation boolean, nullable override title/start/end/location. Unique event/date; SQL validates supplied time syntax/order. Service verifies ownership, actual recurrence membership and merged effective interval. Base date/recurrence edits clear exceptions transactionally; series deletion cascades. Instances are expanded for bounded queries, not persisted indefinitely.

## Academic records and manual plans

StudentCourseRecord: UUID/owner FK, course code/name, NUMERIC(5,2) credits and nullable raw grade, semester label. Index owner/courseCode. Storage checks accept 0–100 only; these bounds do not define an official scale. Repeated codes are separate course attempts. Do not infer earned credits, GPA participation, passing or retake policy.

RegistrationPlan: UUID/owner FK, bounded title, user-reported confirmed boolean and JSON snapshots. Legacy plans snapshot owned manual class events. Imported plans use tagged `{kind:"imported",importId,code,title,registered}` references; partial user attestation lives per section, while root confirmed means all sections were attested. Draft references remain in JSON; the confirmation lifecycle additionally uses the explicit relations below. Index owner. Current selections are reloaded and revalidated for preview/confirmation; snapshots do not independently prove enrollment. Imported draft saves create no calendar events. Subset attestation locks the plan and invokes the existing idempotent import application in the same transaction, then updates registration flags. Registered snapshots cannot be overwritten; revoke/reset first to edit the same draft, or save a new prospective copy. A missing/deleted class makes a plan invalid.

TimetableImport: UUID/owner FK, SHA-256 digest of file bytes and parser/time-profile version, original filename, periodMinutes, normalized/raw section JSON, selected class-code array and TIMESTAMPTZ createdAt. Unique owner/digest and owner/createdAt index. A fourth additive migration creates the table; no previous migration was rewritten. Apply locks the owned import row, skips already selected codes, creates bounded individual CalendarEvent class occurrences with deterministic UUIDs and updates selected codes in one transaction. HT2/unscheduled selections persist without fabricated events. The workbook binary is not retained by the API. Latest-catalog discovery and source-bound confirmation reconciliation/removal are implemented; a general import-history management UI is deferred.

All user-owned FKs cascade on user removal. Profile removal leaves course records intact. Program/course/prerequisite entities remain deferred until verified requirements/data exist. No invented academic tables or Java migrations.

## Migration ownership and validation

Initial schema, integrity constraints and recurrence-null fix are separate chronological migrations. Apply with `prisma migrate deploy`; do not rewrite already-applied migrations. Integration tests exercise actual uniqueness, invalid rating rejection, cascades and cross-owner HTTP access against local PostgreSQL. Never run reference Prisma and owner Flyway against the same development database.

## Explicit confirmation associations

Additive migration `20261018090000_registration_confirmation_lifecycle` creates:

- `ImportedCalendarBinding`: event UUID primary/foreign key, import FK, exact section code, original source DATE, meeting index and retained-state boolean. Indexed by import/code. Event deletion cascades the binding.
- `RegistrationConfirmationGroup`: UUID, plan/import FKs, exact course/parent group key, section codes, active flag and timestamps. Unique `(planId,importId,groupKey)`; indexed `(planId,active)`. Revoke keeps the inactive record; plan deletion cascades it.
- `ConfirmationCalendarBinding`: composite `(groupId,eventId)` primary key joining groups to bindings, indexed by event. Both FKs cascade. Multiple plans can share the same source event safely.

All associations are created only after ownership checks. Source UUID generation remains stable. One-time startup reconciliation is repeatable on every boot: lock globally, attach historical existing owned rows, attach legacy active flags only when no group exists, and never reactivate a previously revoked group. No missing event or timestamp is invented. Runtime reads use indexed binding lookups. Startup duration depends on historical import volume.

Mutations take a transaction-scoped owner advisory lock and the owned plan/import row locks as applicable. Calendar edits/exceptions/deletion use the same owner lock. Impact revision hashes include event content/exceptions and group/plan associations. Group timestamps advance monotonically on lifecycle transitions; stale retries cannot revoke a later reconfirmation. Group flags, snapshots, bindings and event removals commit or roll back together. Kept bindings survive deleted plans to preserve source metadata. Other groups' links and other legacy plans' exact event references protect shared rows.

## Phase A presentation update — 2026-10-19

The academic route is now labeled Academic Planner and `/courses` is a frontend preparation shell. This phase introduces no schema, academic calculation, catalog dataset, API or Java implementation changes. Existing records, profile validation and ownership rules are preserved. See [branding, scope and B/C/D roadmap](../BRANDING.md); the owner requires review before those phases.

## 2026-10-19 — Simplified Course Catalog v1.0

No existing shared course catalog table or syllabus table was present. The v1.0 directory uses curated JSON rather than conflating private StudentCourseRecord or owned TimetableImport with shared metadata. No migrations or deletions occur. Program-specific classification and conditions live in validated JSON; sources remain internal.

Current specification and ingestion/API rules: [Course Catalog v1.0](../business-rules/COURSE_CATALOG.md).

## 2026-10-19 — Structured academic profile and curriculum loading

Implemented stable university/major/specialization/training-mode/cohort selectors, estimated timeline eligibility and exact curriculum-context resolution. GET remains non-mutating; version-2 profile saves preserve original legacy data, require a current revision and require confirmation when changing curriculum with actual attempts. Shared catalog facts now contain 74 reviewed IS-2024 course identities across common/Management/Healthcare contexts. Other cohorts/programs remain explicitly unavailable; descriptions, prerequisites and full grading policy are not inferred. No schema migration, student-record replacement, academic-semester/GPA engine or Java source change. See [current rules, official sources and API](../business-rules/ACADEMIC_PROFILE_AND_CURRICULUM.md).

## Progressive shared catalog — 2026-10-20

Migration 202610200001_shared_course_catalog adds SharedCourse, SharedCatalogProgram and SharedCourseMembership without altering any existing personal table. SharedCourse code VARCHAR(40) is the stable primary key, credits nullable NUMERIC(5,2) with a source-required 0–100 storage constraint, name VARCHAR(200), description/source provenance TEXT and existing validated requirements JSONB. SharedCatalogProgram stores stable ID VARCHAR(80) plus validated metadata JSONB. Membership uses composite courseCode/programId PK, indexed programId, restricted-delete/cascading-update FKs and validated context JSONB including optional contextual credits. There is no owner ID and no cascade from personal deletion. The current closed catalog validator remains the application invariant for program/requirement source semantics; metadata is not arbitrary student input.

Operator summary/curated imports validate, merge known facts conservatively and upsert within a PostgreSQL transaction protected by advisory lock 67204100. No deletes, speculative classifications or personal-table writes. Existing nonempty facts win conflicts; reports preserve differences for review. Source summaries can precede complete curriculum metadata. Startup loads a validated database snapshot; explicit operator file override remains for isolated tests and an empty database uses the reviewed shipped seed. See ../business-rules/COURSE_CATALOG.md for full formats, actual import reports and restart behavior.

## Technology references — 2026-10-20

The small technology mapping uses the existing operator-file reference pattern: canonical taxonomy/tokens in technology-taxonomy.ts and approved relationship evidence/decisions in backend/data/course-technologies.approved.json. Existing SharedCourse codes are stable join keys; no duplicate Course, new SQL table, foreign-key rewrite or migration is added. The import reads current Prisma/PostgreSQL identities/descriptions for evidence checks, then atomically updates only the reviewed sidecar. All existing credit/curriculum/personal tables are untouched. See ../business-rules/COURSE_TECHNOLOGIES.md for normalized identities, approval protection, file-writer serialization, audit reports and reload behavior.
