# Academic records and registration plans handoff

## Progressive Course Catalog — 2026-10-20

The shared catalog now persists in additive SharedCourse (stable code identity and nullable verified DECIMAL credits), SharedCatalogProgram and composite SharedCourseMembership tables, independent of all owned records. Existing validated JSON context/requirement shapes and HTTP projections remain unchanged. Reproduce conservative imports: match normalized codes, fill missing summaries/metadata, preserve known names/descriptions/credits/contexts, report conflicts, retain source evidence privately, lock operator transactions consistently and never delete personal/shared records during ingestion. A curriculum-only update must not erase a summary or duplicate a shared identity. PostgreSQL JSON key order must not cause false metadata conflicts.

General list/detail never auto-select a program from the academic profile; recommendedProgramId is informational. Explicit context overrides shared credits when the context field is present, including null. Missing credits are not zero. General catalog membership is independent of profile/curriculum completeness. Existing academic picker remains curriculum-scoped, unknown numeric credits require explicit personal manual entry, and weighted GPA cannot consume unknown credits. No GPA or registration rule changes. All 401 owner text summaries were imported; 427 shared identities include the 26 prior reviewed courses absent from that text. Only previously reviewed IS-2024 memberships are established, never inferred from summaries. Documents are unavailable plain UI text, with no document endpoint/model. See [full rules, commands, source and import reports](../business-rules/COURSE_CATALOG.md). API loads a validated startup snapshot and needs restart after controlled imports; explicit operator file override remains for isolated datasets. No Java implementation is included.

## Consolidated v1 update — 2026-10-19

The owner consolidated request supersedes historical phase gates and blanket simulation refusal. Personal semester plans, explicit actual/expected final grades, conditional outcomes, owner-rule DTBHK/DTBC/DTBCTL simulations, persisted real in-app switches, portable personal exports and password-confirmed transactional data deletion are implemented. Existing raw records remain untouched and excluded from simulation until deliberately re-entered. Shared catalog/registration/Calendar/goals retain their independent identities. PersonalWorkspace is an additive owned JSON table with revision-checked writes and an empty monotonic tombstone after deletion. No current official UIT policy certification, automatic restore, background notifications or Java implementation is claimed. See [current semester planning and data rules](../business-rules/V1_SEMESTER_PLANNING_AND_DATA.md) for schemas, precise integer arithmetic, limits, privacy, ingestion, deletion and Java reproduction. Actual execution results are in the implementation log.

## 1. Purpose

Persist user-entered academic information and manual schedule plans while refusing unsupported official conclusions.

## 2. User stories

Optionally save academic profile; enter/edit/remove raw course attempts; request analysis and receive precise missing-data reasons; select manually entered classes, preview conflicts, save a plan, and self-attest registration.

## 3. Rules

Verified curriculum/regulations remain unavailable. The owner supplied a prospective timetable on 2026-10-18; sample-specific import is documented in `../business-rules/TIMETABLE_IMPORT_RULES.md`. Never calculate official GPA, earned credits, remaining requirements, prerequisite eligibility or enrollment status from assumptions. Profiles do not gate general features. Every course attempt is independent. Deleting profile retains records. Plans may be saved with conflicts but cannot be confirmed as valid while conflicting; confirmation is explicitly self-reported.

## 4. Entities

User.academicProfile JSON; StudentCourseRecord with owner/courseCode/courseName/credits/raw grade/semester; RegistrationPlan with owner/title/confirmed and JSON snapshots of selected manually entered CalendarEvent class series.

## 5. Relationships

User owns records/plans; FK cascade on user removal. Plans store snapshots, but preview/confirmation revalidates current owned event IDs. Deleted/missing classes make a plan invalid; never silently treat an empty/stale selection as valid.

## 6. Endpoints

GET/PUT/DELETE `/api/v1/academic/profile`; GET/POST `/academic/records`; PUT/DELETE `/academic/records/{id}`; POST `/academic/analyses`. GET/POST `/registration-plans`, POST `/registration-plans/preview`, PATCH/DELETE `/registration-plans/{id}`. GET `/timetable-imports/capabilities` advertises the supplied `.xlsx` sample. POST multipart `/timetable-imports`, GET `/timetable-imports/latest`, POST `/timetable-imports/{id}/preview` and `/apply` implement the owned sample-specific importer. Generated OpenAPI and the timetable rule document define its request/response/limits.

## 7. Requests

Profile: `{university,major,admissionYear,curriculumVersion,currentSemester?}`. Course attempt: `{courseCode,courseName,credits,grade?,semester}`. Plan: `{title,eventIds:["<owned class UUID>"]}`. Confirmation `{confirmed:true}` only after manually registering through the official system.

## 8. Responses

Profiles return `{profile,verified:false}`. Decimal credit/grade values serialize as strings to preserve precision. Analysis returns `{status:"insufficient_data",recordCount,missing,findings:[],message}`. Plans return snapshots, self-reported confirmation and current validity/conflicts; stale selections get an explicit explanation.

## 9. Validation

Profile strings 1–120, year 1950–2100; optional semester <=60. Record code <=40, name <=200, semester <=60. Credits/raw grades stored as DECIMAL with two fractional places and input range 0–100 as a storage bound, not an assumed UIT scale. No inferred passing status. A plan selects 1–50 unique owned class UUIDs and a schedule range <=366 days.

## 10. Errors

401/403 session/CSRF, 404 absent/cross-owner record/plan, 422 invalid DTO, missing class selection or conflicting confirmation. Insufficient academic sources return a successful structured explanation, not invented results.

## 11. Security

All records, profiles and plan selections are owner-scoped. Never trust submitted event snapshots or ownership. Build snapshots on the server from selected owned classes.

## 12. Edge cases

Null grade is valid. Repeated course codes are valid attempts, not deduplicated blindly. Zero entered credits is stored without interpreting earned credits. Missing profiles are valid. Confirmed plans remain self-reported and must be reviewed if class data changes. No official import parser accepts speculative columns.

## 13. Required tests

Integration tests exercise record ownership, profile removal retaining records, truthful analysis, conflicting plan refusal, owned workbook upload, read-only preview, HT2 uncertainty and idempotent concurrent application. Test stale/missing selections and confirmation updates as well.

## 14. Decisions

Prisma Decimal/PostgreSQL NUMERIC avoid floating point storage drift. No program/prerequisite tables or GPA formula are fabricated. Sample-specific timetable import uses an owned JSON catalog and bounded finite calendar events. Complete enrollment compatibility and the curriculum-rule engine still require verified sources.

## 15. Imported plans and exact LT/TH parity

The current Nest implementation additionally supports GET `/timetable-imports/{id}` and `/{id}/schedule`, POST `/registration-plans/imported`, PATCH `/registration-plans/imported/{id}` with `{title,importId,codes}`, and POST `/registration-plans/{id}/registered-sections` with `{codes,attested:true}`. Imported drafts persist tagged class references in existing plan JSON without creating calendar events. Snapshots include `parentClassCode`, `component` and registered flags; current source rows remain authoritative. Revoke/reset before editing registered snapshots, or create a new prospective copy. Plan deletion requires an explicit keep/remove decision for linked Calendar schedules as described below.

Implement equivalent source-backed structural validation in a Java service, independently of UI selection:

1. Parse the complete supported code with anchored grammar: course, letter/digit group, optional track token such as TTNT/ANTT, optional positive numeric practice suffix. Require the course token to equal the row's course code. Keep track tokens in the parent. `IS207.R11.2` maps to `IS207.R11`; `IS207.R110.1` cannot match it.
2. Determine component from imported format/THUCHANH, never suffix alone. Preserve actual HT1/HT2 labels. Explicit standalone project/thesis/internship formats (`ĐA`/`KLTN`/`TTTN`) stay `other` on either sheet and do not acquire an invented LT partner. For paired practice, require an existing same-course lecture parent and agreement with an explicit `MA LOP LT`. Contradictory/unsupported rows cannot be confirmed without source review.
3. Source presence of practice linked to an existing lecture makes that course's lecture alternatives require TH; do not invent a requirement for lecture-only courses. Selected practice must match the exact selected LT parent. Reject duplicate lecture/practice components per course and duplicate request codes.
4. Allow incomplete/mismatched drafts and report structured issues. Before attesting, validate the union of previous registered flags and the new subset, then reject class overlaps. A required LT/TH pair initially needs both components. Serialize plan/import mutations and insert deterministic finite event IDs idempotently in the same transaction as flags. Preserve HT2 uncertainty and user-reported enrollment semantics.
5. Enforce the same validation in legacy `/apply` on the applied/requested union. For event-based plans, recover owned imported membership from deterministic source IDs rather than editable event titles, then reject invalid imported subsets on confirmation. Do not infer identities for arbitrary manual events. Historical applied selections are revalidated without silently rewriting flags or events; current runtime provenance uses indexed explicit bindings; startup reconciliation alone scans historical applied schedules.
6. Return `sectionValidation:{valid,issues,creditSummary}` for imported preview/current plan validation. Issues contain kind, code, relatedCodes and a Vietnamese message. Preserve each row's SOTC as `sourceCredits`. No verified combined LT/TH credit model exists: return null course total and incomplete credit summary for courses containing source TH; never sum or take a maximum. Count a consistent lecture-only source value once. Legacy event validation omits credit summary.

Required parity cases: valid R11+R11.1, invalid R11+R12.1, R11 versus R110.1, same parent but different course field, track parents, absent LT, missing required TH, lecture-only confirmation, duplicate LT/TH/request codes, contradictory source linkage, persisted invalid draft with zero calendar writes, forged attestation rejected with zero flags/events changed, invalid direct apply, legacy imported-event subset rejection, valid pair retry/concurrency, owner/CSRF rejection and unknown combined credits. `contracts/fixtures/section-groups.sample.xlsx` is synthetic, not official UIT data. The existing PostgreSQL acceptance suite and generated OpenAPI are executable references. No Java/Spring Boot code is implemented in this repository.

## 16. Course-code tools boundary

The frontend dialog exports the currently selected imported section codes and stages exact catalog matches from pasted comma/newline lists. Explicit replacement updates an editable draft only; save and attestation use the existing APIs and canonical rules above. Unknown/needs-review codes are explained rather than guessed, and malformed/incomplete combinations cannot bypass confirmation. The optional registration script is safely serialized plain text for user-controlled use; MyUIT never runs it, accesses the portal or submits registration. No new Java endpoint or script-execution API is needed. See `../business-rules/COURSE_CODE_TOOLS.md` for bounds, compatibility limits and test scenarios.

## 17. Acceptance

Equivalent raw-data persistence, validation and missing-input messages in Java. No Java source is supplied. Extend models/calculations only after documenting official source provenance and expected examples.

## Reversible confirmation parity

The current reference implementation adds explicit source-event bindings, per-plan exact course/parent confirmation groups and a many-to-many join. Use equivalent Java-owned migrations; do not run Flyway and Prisma migrations against the same database. Revoke/reset preserves draft codes and atomically clears flags; deleting a plan cleans its groups/joins while respecting the user's explicit keep/remove Calendar choice. Preserve other groups' linked schedules and other legacy plans' exact event references. Retained events preserve source metadata after plan deletion.

Follow impact/revoke/delete request shapes, revision checks, owner serialization and idempotency in [API guidelines](../api/API_GUIDELINES.md). Reconfirmation reuses deterministic events and creates only missing explicitly requested meetings without overwriting edits or cancellation exceptions. HT2 remains unscheduled. Reconcile only existing legacy rows/flags at startup; never reactivate a stored revoked group. Surface missing historical meetings rather than manufacturing them.

Required parity: group keep/remove, reset and draft editing, lecture-only independence, HT2 with zero generated events, shared active/retained plans, deletion with both choices, legacy exact-reference protection, repeated/concurrent requests, stale decisions after edits or reconfirmation, owner/CSRF checks and database-failure rollback after associations were changed. These operations never call or change university enrollment. No Java implementation was supplied.

## Phase A presentation update — 2026-10-19

The academic route is now labeled Academic Planner and `/courses` is a frontend preparation shell. This phase introduces no schema, academic calculation, catalog dataset, API or Java implementation changes. Existing records, profile validation and ownership rules are preserved. See [branding, scope and B/C/D roadmap](../BRANDING.md); the owner requires review before those phases.

## 2026-10-19 — Simplified Course Catalog v1.0

The v1.0 catalog is a separate read-only directory with program-specific metadata and normalized code/name search. Preserve its session access, response projections and no-write boundary when the owner later implements Java. Do not create syllabus/document models or modify student attempts on reads. No Java source change occurs in this task.

Current specification and ingestion/API rules: [Course Catalog v1.0](../business-rules/COURSE_CATALOG.md).

## 2026-10-19 — Structured academic profile and curriculum loading

Implemented stable university/major/specialization/training-mode/cohort selectors, estimated timeline eligibility and exact curriculum-context resolution. GET remains non-mutating; version-2 profile saves preserve original legacy data, require a current revision and require confirmation when changing curriculum with actual attempts. Shared catalog facts now contain 74 reviewed IS-2024 course identities across common/Management/Healthcare contexts. Other cohorts/programs remain explicitly unavailable; descriptions, prerequisites and full grading policy are not inferred. No schema migration, student-record replacement, academic-semester/GPA engine or Java source change. See [current rules, official sources and API](../business-rules/ACADEMIC_PROFILE_AND_CURRICULUM.md).

## Solid technology tags — 2026-10-20

The catalog adds optional technologies:[{id,name}] to list/detail, with no technology write/filter endpoint. Older curriculum responses may omit it. Reproduce canonical identity distinctions, explicit approval separate from proposal confidence/status, per-course NFC evidence checks, source/description digests, private review metadata, and relevance/priority/stable-ID ordering. Unapproved/rejected/stale relationships never appear publicly. Missing/invalid optional review files must not hide course summaries. Sidecar maintenance reads current Prisma/PostgreSQL evidence but never rewrites shared courses, credits, memberships or owned records. Existing approvals require explicit supersedes for a different candidate; explicit rejected decisions revoke the exact known relationship. No Java source or speculative SQL entities are required by this task. See ../business-rules/COURSE_TECHNOLOGIES.md for fixtures, explicit owner-approved activation of 68 relationships (55 still pending) and parity details.
