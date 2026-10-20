# Academic data rules and blocked calculations

## Consolidated v1 update — 2026-10-19

The owner consolidated request supersedes historical phase gates and blanket simulation refusal. Personal semester plans, explicit actual/expected final grades, conditional outcomes, owner-rule DTBHK/DTBC/DTBCTL simulations, persisted real in-app switches, portable personal exports and password-confirmed transactional data deletion are implemented. Existing raw records remain untouched and excluded from simulation until deliberately re-entered. Shared catalog/registration/Calendar/goals retain their independent identities. PersonalWorkspace is an additive owned JSON table with revision-checked writes and an empty monotonic tombstone after deletion. No current official UIT policy certification, automatic restore, background notifications or Java implementation is claimed. See [current semester planning and data rules](V1_SEMESTER_PLANNING_AND_DATA.md) for schemas, precise integer arithmetic, limits, privacy, ingestion, deletion and Java reproduction. Actual execution results are in the implementation log.

The owner supplied a prospective UIT timetable on 2026-10-18, allowing sample-specific timetable parsing (see `TIMETABLE_IMPORT_RULES.md`). A reviewed IS-2024 course reference is now available; complete applicable grading/eligibility policies and other curricula remain unavailable. A timetable does not establish academic policy: GPA, earned credits, curriculum completion, prerequisites and scenario formulas remain unavailable. Do not infer these rules from the workbook or repeatedly request inputs the owner will supply later.

Academic profile is optional. Users supply university, major, admission year, curriculum version and optionally current semester. Store provenance as unverified; this is not an assertion of official curriculum support.

Each entered course attempt has code/name, decimal credits, optional decimal raw grade and a semester label. Repeated codes represent distinct attempts and must not be collapsed without verified retake rules. Input bounds of 0–100 and two decimal places are storage validation only, not the UIT grade scale. Entered credits are not automatically earned credits or GPA-contributing credits. Removing the profile leaves course attempts intact.

The analysis endpoint checks whether profile/records exist and always lists missing verified curriculum/regulations until those sources are implemented. It returns an explicit `insufficient_data` explanation and empty findings. The guided UI asks for direction and explains relevant required sources; it is not a free-form chatbot or an unofficial deterministic formula presented as official GPA.

Implement calculations only after documenting a real source, its scope (university/major/year/version), effective dates, excluded categories, grade scale, pass/fail rules, repeated attempts, rounding and sample expected outputs. Tests must distinguish entered, earned and GPA-contributing credits and missing records. Do not predict course difficulty from grades.

## Phase A presentation update — 2026-10-19

The academic route is now labeled Academic Planner and `/courses` is a frontend preparation shell. This phase introduces no schema, academic calculation, catalog dataset, API or Java implementation changes. Existing records, profile validation and ownership rules are preserved. See [branding, scope and B/C/D roadmap](../BRANDING.md); the owner requires review before those phases.

## 2026-10-19 — Structured profile and reference data

A reviewed IS-2024 course list is now available as shared reference data, not as an official academic-result or grading policy. The profile uses validated stable IDs, dependent specialization/cohort resolution and disclosed estimated semester options. Actual attempts and raw grades are preserved. See [profile and curriculum rules](ACADEMIC_PROFILE_AND_CURRICULUM.md). Existing GPA/earned-credit refusal remains appropriate until the complete applicable calculation policy is verified.
