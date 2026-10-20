# Academic Planner refinement

Implemented 2026-10-19. This supersedes the Academic Planner presentation in [the initial v1 workspace](V1_WORKSPACE.md). It does not change the academic calculation engine, API schemas or official policy assumptions.

## Focused layout

The page contains its heading, compact academic profile and semester workspace with GPA summary. The route surface is #F4F8FF; forms and table bodies remain white. The profile banner uses #15386D with white/#DAE8FF text and a white edit action. Existing reconciliation warnings and the editor remain readable on white. Profile deletion keeps its original confirmation and API handler inside the editor's distinct dangerous-actions area; it is absent from the saved navy banner.

Every first-semester header uses #DEF4F0 / #0D6259 / #80CFC0; every second-semester header uses #FFF0CD / #875613 / #E4BC68. Sequence labels accompany the colors, which never indicate grade type or academic success. Header heights/actions remain aligned. Desktop uses two four-column semester tables beside a summary of at least 320px, approximately 28% where practical. Narrower layouts place the summary below the tables; mobile stacks semester cards. The summary uses normal document scrolling, avoiding sticky or nested-scroll traps.

The expanded GPA panel retains actual general/cumulative averages, earned credits, projected cumulative average, target and required-average limitations. Current/projected/target values have stronger hierarchy; projections use a light-blue inset. Per-semester cumulative results appear in a compact semantic table showing semesters with planned courses. Its actual column is empty-state text unless that semester has an actual numeric grade, so a future term does not appear to have completed results merely because an older cumulative value carries forward internally. Calculated values are unchanged. Semester footers omit duplicated projection values when no differing projected result exists, distinguish projected-only terms and disclose missing grades without repeated dash sequences.

## One grade column, two preserved fields

Tables show Course, Credits, Grade and Edit. A numeric attempt has one effective input and a small text button identifying Actual or Projected. Actual wins when present, including zero; otherwise the saved expected value is shown. With both fields empty, a semester preceding the explicitly saved profile semester suggests actual entry; the current/future/unknown context suggests projected entry. No date-based completion is inferred, and a suggested type never creates a grade.

Inline editing updates only that displayed field. The type button or Edit opens the existing attempt editor with one grade input and an explicit type selector. Switching the editor's type changes the field being edited, preserving both values. A separate explicit action can copy a saved projection to an empty actual field, retaining the projection. Clearing actual permits the saved projected value to become effective; clearing both leaves no result. Ordinary grades retain 0–10 / one-decimal validation, and blank is null. Conditional courses retain unknown/pass/fail selectors and exclusion from GPA. Course identity, credits/components, semester, retake/improvement and deletion controls remain accessible.

All previews and saves still use the existing shared validatePlan/calculatePlan functions, revision-checked workspace API and actual-over-expected calculation rules. No semester/GPA formula changed. Source catalog/program identities survive personal edits. Retakes still select the highest applicable result and earn credits once; unsupported conflicting credits and repeated-course target solving remain disclosed.

## Original history and curriculum

The old raw-results and curriculum table sections, filters and expandable requirements are removed from this page. They are not hidden or collapsed duplicate interfaces. The semester picker still loads the saved profile's curriculum through its existing API, supports searchable multi-selection and manual courses, and retains repeat confirmation. The independent Course Catalog and its data/APIs remain intact.

If original raw records exist, a small notice opens a one-record reconciliation workflow. It displays the original code/name, credits, raw grade and semester string without modification. The attempt editor starts with no converted grade, and the user chooses the semester, validates credits, enters a final grade and acknowledges reconciliation before adding it to the unsaved plan. Saving remains explicit. Raw grade 90, for example, remains 90 in the archive and is never silently interpreted as 9.

Reconciled attempts use `legacy:<record-id>` within the already supported string-ID field. Reopening the same source opens its existing attempt, preventing another automatic copy. Deleting that personal attempt does not delete the original and allows deliberate reconciliation again. Historical manual attempts with other IDs are not guessed to be the same result: existing duplicate-course confirmation applies, and users must distinguish actual retakes. Original raw rows remain excluded from calculations and present in portable exports; compatibility CRUD endpoints remain unchanged. There is no destructive migration or background conversion.

## Evidence

Captures contain synthetic local accounts, attempts and raw grade fixtures. No image files were supplied with the text attachment; actual renders were inspected during implementation. Earlier v1 screenshots remain historical comparisons.

| Viewport    | Current planner                                        |
| ----------- | ------------------------------------------------------ |
| 1440 x 1000 | [Desktop](screenshots/academic-refinement-desktop.png) |
| 1366 x 900  | [Laptop](screenshots/academic-refinement-laptop.png)   |
| 820 x 1180  | [Tablet](screenshots/academic-refinement-tablet.png)   |
| 390 x 844   | [Mobile](screenshots/academic-refinement-mobile.png)   |

Detail captures: [desktop semester](screenshots/academic-first-semester-desktop.png), [desktop GPA](screenshots/academic-gpa-summary-desktop.png), [mobile semester](screenshots/academic-first-semester-mobile.png), [mobile GPA](screenshots/academic-gpa-summary-mobile.png). The skip link is suppressed only during the GPA element capture to avoid a fixed-position capture artifact; application focus styling is unchanged.

See [the implementation log](../IMPLEMENTATION_LOG.md) for actual unit, integration, browser, formatting and build results. These viewport checks do not certify physical devices, Firefox/Safari, accessibility conformance or current UIT policy. Profile deletion is verified through cancellation and absence of DELETE requests; no profile record is deleted for this UI task.
