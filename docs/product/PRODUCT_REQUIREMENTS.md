# MyUIT product requirements

## Consolidated v1 update — 2026-10-19

The owner consolidated request supersedes historical phase gates and blanket simulation refusal. Personal semester plans, explicit actual/expected final grades, conditional outcomes, owner-rule DTBHK/DTBC/DTBCTL simulations, persisted real in-app switches, portable personal exports and password-confirmed transactional data deletion are implemented. Existing raw records remain untouched and excluded from simulation until deliberately re-entered. Shared catalog/registration/Calendar/goals retain their independent identities. PersonalWorkspace is an additive owned JSON table with revision-checked writes and an empty monotonic tombstone after deletion. No current official UIT policy certification, automatic restore, background notifications or Java implementation is claimed. See [current semester planning and data rules](../business-rules/V1_SEMESTER_PLANNING_AND_DATA.md) for schemas, precise integer arithmetic, limits, privacy, ingestion, deletion and Java reproduction. Actual execution results are in the implementation log.

## Scope and phase gate

MyUIT is a student productivity application for personal schedules, self-directed learning goals, and verified academic insights. Calendar and goals remain usable without academic information or a student ID. The initial execution covered Phase 0–1; on 2026-10-17 the owner subsequently authorized continuous development through Phases 2–6. This supersedes the original phase approval gates while preserving official-input and no-Java restrictions.

Phase 1 delivered Vietnamese responsive demo UI. The current implementation adds NestJS/PostgreSQL authentication, goals, calendar, manual plans and raw academic records. Official import/calculation engines remain blocked by missing sources. No Java source, background push, paid/AI service or external deployment is included. The table below preserves module targets; actual verified implementation status is maintained in FEATURE_STATUS.md and the implementation log.

## Module requirements

| Module         | Phase 1 acceptance                                                                                                                  | Later implementation                                                                                |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Authentication | Login/register forms, validation, password visibility, explicit simulation feedback                                                 | Secure sessions, password hashing, rate limiting, ownership, recovery with configured mail delivery |
| Dashboard      | Today's schedule, active goals, quick check-in/journal; academic summary only if optional demo profile is enabled                   | Real records through REST                                                                           |
| Calendar       | Day/week/month structure, date navigation, sample one-time event interactions and overlap warnings                                  | Backend CRUD, bounded weekly recurrence, occurrence exceptions, import/registration plans           |
| Learning goals | List/detail, create/edit/status/delete, search, check-in, monthly goal popover, notes, optional rating, streak/total/remaining days | Owned resources, persistence, server-authoritative validation/calculations                          |
| Academic       | Missing-data explanation, optional profile preview, unavailable analysis action with reason                                         | Verified curriculum, records, deterministic calculations and guided analysis                        |
| Settings       | Demo display name, fixed initial timezone, optional academic preview, confirmed demo reset                                          | Persisted profile/preferences                                                                       |

## Confirmed decisions

- Users choose their own learning material. No generated roadmap, knowledge grading, or AI chatbot.
- Goals do not create general calendar events. No percentage-based mastery/progress bars.
- One daily entry per goal/date; check-in, note, and self-rating are independent.
- Today stays neutral until checked in; only completed past days can be marked missed.
- Personal event overlaps warn but do not block saving. Registration plans require stronger explicit conflict handling later.
- MyUIT is independent from UIT, performs no official registration and does not verify enrollment.

## Missing external inputs

1. Received on 2026-10-18: representative UIT prospective XLSX; sample-specific parsing is implemented. Remaining timetable inputs: period 12–14 times, missing schedule intervals and verified enrollment/compatibility rules.
2. One verified curriculum with university, major, admission year, version, and prerequisite definitions.
3. Applicable GPA, retake, pass/fail, excluded-credit, and earned-credit regulations with provenance.
4. Later: hosting, session topology, database environment, and optional recovery mail provider.

Missing curriculum/grading inputs block official academic calculations. The supplied timetable establishes only the documented sample-specific parsing scope; it does not establish enrollment eligibility.

## Owner review

Review the integrated desktop/mobile product, generated REST contract and Java handoffs. Supply verified university inputs to unblock the remaining importer and academic calculations. Continuous independent work is already authorized; no repeated per-phase confirmation is required.

## Phase A branding/navigation revision — 2026-10-19

The new owner brief scopes this execution to branding, seven navigation items, route metadata and a course-catalog shell. B/C/D require review. Existing academic data and registration/calendar/goal boundaries remain unchanged. See [delivery scope and future acceptance boundaries](../BRANDING.md).

## 2026-10-19 — Simplified Course Catalog v1.0

The subsequent v1.0 request authorizes the simplified course directory and cancels every syllabus/document requirement. Required scope is course-level search/filter/detail, owner-curated concise descriptions and verified credits/contextual classifications/conditions, with honest missing states. No AI summaries, file platform or unrelated planner changes.

Current specification and ingestion/API rules: [Course Catalog v1.0](../business-rules/COURSE_CATALOG.md).

## 2026-10-19 — Structured academic profile and curriculum loading

Implemented stable university/major/specialization/training-mode/cohort selectors, estimated timeline eligibility and exact curriculum-context resolution. GET remains non-mutating; version-2 profile saves preserve original legacy data, require a current revision and require confirmation when changing curriculum with actual attempts. Shared catalog facts now contain 74 reviewed IS-2024 course identities across common/Management/Healthcare contexts. Other cohorts/programs remain explicitly unavailable; descriptions, prerequisites and full grading policy are not inferred. No schema migration, student-record replacement, academic-semester/GPA engine or Java source change. See [current rules, official sources and API](../business-rules/ACADEMIC_PROFILE_AND_CURRICULUM.md).
