# Personal semester planning and data management

Effective product decision: owner consolidated v1 request, 2026-10-19. This document supersedes earlier blocked-simulation statements. It does not certify current UIT regulations. Decisions 790/2022 and 1393/2023 PDFs were not present in the repository; later amendments have not been verified. Calculations implement only the explicit owner-supplied rules.

## Storage and identity

The additive `PersonalWorkspace` table has one owned JSON plan, preferences and a monotonic integer revision. It does not reuse RegistrationPlan. Reads return empty defaults without writing. Plan/preference writes lock the owner User row, compare revision, and atomically increment it; stale edits return 409. Full document saves are capped at 1,000 attempts and 40 semesters (20 academic years). Two main semesters per year; summer results are manually assigned to term 2.

Each attempt has a stable personal ID, semester number, code/name/academic-credit snapshot, nullable LT/TH components, actual/expected final grade, numeric/conditional kind, conditional result and initial/retake/improvement type. Multiple attempts are allowed, including in the same semester. Catalog code and source program ID remain in the snapshot when personal fields are edited. These references are provenance, not proof of elective eligibility, registration, prerequisite compliance or graduation. No course/grade write changes shared catalog, Calendar or registration data. Profile changes retain the plan and all historical references.

Actual grades are self-reported 0–10 values with at most one decimal place; blank is null, distinct from zero. Expected grades are hypothetical. Actual replaces expected for the same attempt, while the old expected value remains stored. Numeric credits are positive, at most 100 with two decimal places. Known LT/TH components must sum exactly to total academic credits; no tuition conversion. Conditional courses never use numeric grades or GPA credits. Zero conditional credits mean unknown credit metadata, not an asserted official zero-credit course. Reviewed ME001, PE231 and PE232 picker entries default to conditional results; manual entries let the user choose this kind.

Legacy StudentCourseRecord values and semester strings are retained without automatic conversion or inclusion in the new simulation. The refined UI exposes one record at a time in a focused reconciliation dialog and retains portable export access. Users deliberately choose an attempt semester, inspect credits and enter a valid final grade; raw grades (including values above ten) are never coerced. A newly reconciled attempt uses `legacy:<record-id>` as its stable personal ID, preventing repeated reconciliation of that same source from creating another attempt. Reopening it edits the linked personal attempt. Existing unlinked manual entries are not silently matched by code; the normal repeated-course confirmation still applies. Originals remain unchanged and excluded from all planner calculations. Legacy raw CRUD APIs remain compatible, but the redundant raw-results table/editor is removed from this page. The old analysis endpoint remains a legacy missing-official-input check. No I/M/BL workflow is introduced.

## Reproducible calculations

Use grade tenths and credit hundredths as integers. Weighted points are the sum of grade-tenths times credit-hundredths; divide by ten times the credit-hundredths sum. Round once, half upward, to two decimals. The TypeScript implementation uses BigInt; Java can reproduce this with BigInteger/BigDecimal and HALF_UP, without rounding intermediate sums.

- Semester average (DTBHK): all numeric graded attempts in that semester, including grades below 5.
- General average (DTBC): highest applicable numeric grade per normalized course identity, including failing results.
- Accumulated average (DTBCTL): the same highest-grade selection restricted to grades at least 5. Accumulated credits count each passing identity once.
- Identity: original catalog code if known, otherwise trimmed uppercase personal code. Semester membership remains independent of cumulative identity.
- Actual metrics use actual grades only. Projected metrics use actual, falling back to expected. Each semester's cumulative value uses only attempts up to that semester; editing an expected grade recalculates all subsequent terms.
- Inconsistent repeated credit or grade-kind snapshots block general/cumulative metrics with a conflict state. Semester-specific averages remain inspectable. No arbitrary credit choice is made.
- Missing expected grades produce a partial projection and unknown target evaluation. Null averages represent zero eligible credits, not zero GPA.
- Target comparison uses displayed two-decimal cumulative averages. Required remaining average is offered only for unique numeric course identities without credit conflicts, with all remaining courses assumed to pass at least 5. Its lower bound rounds upward to two decimals, is clamped to the passing threshold, and explicitly reports values over 10 as infeasible. Retake target solving is deliberately unavailable.

The owner's example eight-term progression cannot be independently reproduced without its original weighted course rows. It is not hardcoded or seeded as user data.

## API and UI

All paths are under `/api/v1` and require the existing session. Writes also require CSRF and same-origin validation.

| Method/path                         | Body or query                            | Result                                                                  |
| ----------------------------------- | ---------------------------------------- | ----------------------------------------------------------------------- |
| GET /users/me/workspace             | None                                     | Revision, plan, preferences, deterministic calculation                  |
| PUT /users/me/workspace/plan        | `{revision, plan}`                       | Updated workspace; 422 invalid nested fields, 409 stale revision        |
| PUT /users/me/workspace/preferences | `{revision, preferences}`                | Exact four boolean fields; preserves plan                               |
| GET /users/me/export                | `scope=all                               | goals                                                                   | academic`, `format=json | csv | md`, `private=true | false` | Download; all-scope requires JSON |
| DELETE /users/me/personal-data      | `{confirmation:"XÓA DỮ LIỆU", password}` | 204; 403 bad password/CSRF, 422 bad confirmation, 429 repeated failures |

The plan editor offers searchable curriculum multi-selection, manual fallback, explicit repeat confirmation, personal edits, inline final grades, conditional outcomes and save/reload. Draft calculations update immediately; saves remain explicit. Unsaved state is visible and browser unload prompts are supported; internal route changes currently require saving first. Desktop pairs semesters beside a compact sticky summary; mobile stacks them with bounded table scrolling. Profile remains compact after save, and curriculum references appear after the planner.

## Preferences and Overview

Calendar reminders, per-goal check-in reminders and deadlines within three days control actual in-app hints on Overview. There is no push/email/background delivery. Reduced motion changes animation/transition CSS. Preferences persist in the owned workspace; demo preferences remain in memory. Switches use keyboard-operable buttons with role=switch and aria-checked. Overview retains all today's owned events with completed/ongoing/upcoming labels and existing independent journal/check-in actions. Its daily technology/learning sentence is explicitly MyUIT editorial text, not a quotation attributed to a famous person; rotation uses Asia/Ho_Chi_Minh calendar dates.

## Export and deletion

Exports use a RepeatableRead snapshot. Full JSON includes account identity, academic profile, every plan attempt and calculation, raw records, goal histories, preferences, original Calendar series and exceptions, registration confirmation associations, and timetable source snapshots; passwords/hashes/sessions/CSRF are never selected. It embeds an academic CSV as a convenience. There is no ZIP wrapper or automatic restore endpoint.

Goal CSV/Markdown includes dates, completion, description/roadmap as stored, chronological notes, check-ins and self-ratings. Markdown/JSON include existing streak/study-day statistics, timezone and calculation date, with completed goals anchored to their actual completion date where available. Academic Markdown/JSON includes profile, actual/projected records, calculations, target, rules and legacy limitations. Academic CSV is the attempt table; use Markdown/JSON for the complete analysis context.

Private reports omit account/email/UUID fields and whitelist structured academic profile fields; legacy opaque personal profile fields are excluded. User-authored free text may still contain personal information; the UI asks users to review it before sharing. Full backup always includes identifiers and says so. CSV quotes fields and prefixes spreadsheet-formula-leading values with an apostrophe. Markdown escapes user text outside structured code blocks. No AI provider receives data.

Deletion requires a separate dialog, exact typed phrase and current password, plus session/CSRF; failed confirmation is rate limited. It removes owned plans/confirmation links, Calendar series/exceptions/bindings, timetable imports, goals/entries, raw results and academic profile in one transaction. Shared catalog/registry and login account/session remain. Only an empty default workspace with incremented revision remains as a concurrency tombstone, preventing stale pre-deletion plan saves from resurrecting personal data. An account can create fresh data afterward. Account deletion is not implemented.

## Curated ingestion

`npm --workspace backend run catalog:ingest -- <input.json|csv> <base.json> <new-output.json>` validates curated input, merges new course identities, preserves the base and exclusively creates a new output file. Existing course/program conflicts require manual review. It never swaps the production catalog, scrapes data or infers missing requirements. JSON uses the existing catalog schema. CSV header is:

```text
code,name,description,credits,programId,knowledgeGroup,requirementType,recommendedSemester,electiveGroup,sourceReference
```

Blank metadata remains unknown; program IDs/groups must already be reviewed in the base, and non-null credits require a source. CSV requirements remain unverified (empty relationship list). The operator must verify applicability and sources before adopting the output; ingestion validates shape, not source authenticity.
