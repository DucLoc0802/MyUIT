# Frontend audit — 2026-10-17

## Scope and evidence

Reviewed all App Router routes, shared components, provider, API client, design styles, existing browser tests, Nest controllers/DTOs and generated OpenAPI. Ran the existing API against local PostgreSQL and Next in API mode. Created a separate synthetic account, goal with a previous journal and two overlapping personal events; no official university data was used.

Before implementation, Chromium captured 27 screenshots across nine routes at 1440×1000, 820×1180 and 390×844. Screenshots and machine results are local ignored artifacts under `.tools/ui-audit/before/`. Inspected representative desktop goals/calendar/dashboard, mobile detail and tablet academic images. No document overflow or page exceptions occurred in this baseline sweep. This does not establish keyboard accessibility or complete interactions.

## Existing screens

| Screen                                   | Working integration                                                  | Baseline issues                                                                                                                                                                                                                       |
| ---------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dashboard `/`                            | Owned events, goals, journal and check-in                            | Large decorative welcome area; academic setup absent; streak recalculated in browser; all today events presented without upcoming distinction                                                                                         |
| Goals `/goals`                           | Create, edit/status/archive through form, search/filter, check-in    | Decorative fake heatmap and filler card dominate; tiny statistics/actions; API statistics ignored                                                                                                                                     |
| Goal detail `/goals/[goalId]`            | Persisted independent note/rating/check-in; monthly calendar         | Repeated title/card; check-in-only history omitted; focus return needs review                                                                                                                                                         |
| Calendar `/calendar`                     | Persisted single and weekly event CRUD, occurrence overrides         | Day/week are stacked lists rather than time-positioned calendars; overlaps visually hidden; network failures transient; event details immediately edit; series delete hidden after switching scope; misleading demo copy in live mode |
| Registration plans `/registration-plans` | Manual class selection, backend preview/conflicts, save, attestation | No visual timetable preview, loading/retry, selected class count or explicit stages; incorrect breadcrumb; official file parser is unavailable, not mocked                                                                            |
| Academic `/academic`                     | Optional profile, raw records CRUD, insufficient-data analysis       | Long profile form dominates; no academic status column; missing-source explanation could better distinguish entered and verified information                                                                                          |
| Settings `/settings`                     | Saved display name, email/timezone, logout                           | Basic presentation; reminder scope needs clear explanation; academic profile maintained separately                                                                                                                                    |
| Login/register                           | Real cookie sessions, CSRF, password visibility, native validation   | Live link incorrectly says demo; errors detached from form; limited field guidance                                                                                                                                                    |
| Loading/error/not-found                  | App Router boundaries                                                | Shared typography and actionable recovery need consistency                                                                                                                                                                            |

Explicit demo mode is isolated under `src/demo`; it is not production persistence. No major route is solely a placeholder in API mode. Official import and GPA/curriculum computation intentionally remain unavailable.

## Prioritized findings and implementation order

| ID     | Priority | Finding                                                                                             | Status before implementation |
| ------ | -------- | --------------------------------------------------------------------------------------------------- | ---------------------------- |
| NAV-1  | High     | Required Vietnamese labels, plans breadcrumb and active parent                                      | Open                         |
| NAV-2  | High     | Mobile sidebar lacks modal focus containment/Escape/return                                          | Open                         |
| VIS-1  | High     | Small low-contrast type, undersized touch controls, ornamental blocks, layered CSS overrides        | Open                         |
| GOAL-1 | Critical | API mode independently recalculates server-owned streak/statistics                                  | Open                         |
| GOAL-2 | High     | Dense goal actions and missing check-in-only history                                                | Open                         |
| CAL-1  | High     | No hourly axis, proportional positioning or overlap lanes                                           | Open                         |
| CAL-2  | High     | Need read-only details, explicit occurrence/series actions and reliable whole-series deletion       | Open                         |
| CAL-3  | High     | Persistent loading/retry, range request races, full timezone disclosure, clear conflict warnings    | Open                         |
| DASH-1 | Medium   | Concise upcoming calendar/goals and academic setup prompt                                           | Open                         |
| AUTH-1 | Medium   | Contextual errors, accurate links, validation/password guidance                                     | Open                         |
| ACAD-1 | Medium   | Readable records/status, guided honest analysis and retry                                           | Open                         |
| PLAN-1 | Medium   | Two-pane manual selection and actual occurrence preview, explicit save versus attestation           | Open                         |
| A11Y-1 | High     | Dialog focus return, keyboard navigation, touch sizes, non-color status and responsive verification | Open                         |

Implement layout/navigation, goals, calendar, dashboard, authentication/settings, academic/plans, then cross-screen QA. Preserve existing endpoints and independent journal semantics. Do not add percentage learning progress or goal events to the personal calendar.

## Contract boundaries and smallest proposals

- Goal GET responses already expose `statistics.asOfDate/currentStreak/totalStudyDays/remainingDays`; use those values in API mode. Demo calculations remain explicit simulation only.
- Events already support a date range, UTC instants, weekly recurrence and occurrence PUT/DELETE exceptions. Render intervals and lanes on the client as presentation; do not implement an alternative recurrence engine. Series mutations use raw series IDs, never occurrence IDs.
- Events accept one date and same-day start/end; overnight and multiple end-date events are unsupported. Explain the constraint rather than silently truncating. A future minimal contract extension would explicitly add an end date with timezone-aware validation.
- Occurrence exceptions support title/time/location/cancellation, not description/category/date. Expose those restrictions and the whole-series route. Restore is supported by deleting a dated exception; no backend change is needed.
- Official import capability reports `awaiting_official_sample` with no supported formats. An upload/parser flow requires actual source files and verified parsing first.
- Academic records are raw values; no verified GPA, pass/fail, accumulated-credit or remaining-course endpoint exists. Show unverified status and missing requirements; do not derive them. Backend changes would require verified curriculum/regulations and expected examples, which the owner will supply later.
- Plans are personal snapshots; confirmation is user attestation, never official enrollment verification. Existing preview endpoint is authoritative for conflicts.
- No authentication rewrite, database changes, new library, Java implementation or deployment is required for this frontend task.

## Implementation results

The baseline table above records the pre-change state. Current resolution is tracked below; it does not erase the original findings.

| Finding | Current outcome                                                                                                                                                                                                                     |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| NAV-1   | Resolved: exact requested Vietnamese destinations, Calendar active parent for registration plans and correct breadcrumb/account controls                                                                                            |
| NAV-2   | Resolved: Radix modal drawer at tablet/mobile sizes, containment/Escape/return tested                                                                                                                                               |
| VIS-1   | Addressed: replaced the layered stylesheet with consistent neutral tokens; removed welcome art, fake heatmap, growth bars and filler card; readable fields/cards and larger mobile controls                                         |
| GOAL-1  | Resolved: API mode uses server statistics; missing statistics display an unavailable marker, never a local substitute; demo remains explicit                                                                                        |
| GOAL-2  | Addressed: compact goal summary/actions, status editing/archive, independent journal/check-in, check-in-only history and mobile monthly dates                                                                                       |
| CAL-1   | Resolved: actual hourly axes, proportional blocks and overlap lanes in day/week; real month view retained                                                                                                                           |
| CAL-2   | Addressed: read-only details, explicit occurrence versus series editing/deletion, dated exception restoration and recurrence-change confirmation                                                                                    |
| CAL-3   | Addressed for current account-zone workflow: persistent loading/error/retry, latest-request handling, saved-POST refresh recovery and timezone disclosure; cross-zone normalization remains a documented boundary                   |
| DASH-1  | Resolved within available APIs: concise upcoming events, server goal summaries and academic setup/profile entry; no invented GPA                                                                                                    |
| AUTH-1  | Addressed: accurate links, contextual errors, Vietnamese native constraints, password visibility, saved profile/reminder explanation and private-endpoint expiry redirect                                                           |
| ACAD-1  | Addressed within available APIs: raw records/status, save feedback, retry and structured missing-source guidance; no unsupported academic calculation                                                                               |
| PLAN-1  | Addressed: class selection and actual server-occurrence preview panes, full-duration conflict check, loading/retry and separate saved draft/attestation stages                                                                      |
| A11Y-1  | Addressed for tested Chromium workflows: visible focus, corrected form return focus, modal navigation, pending feedback, larger mobile controls and spoken date states; full accessibility certification remains outside this audit |

### Integration decisions

No Nest business rule, DTO, schema, migration, authentication policy or OpenAPI contract was changed. Existing operations remain real API persistence. Added shared `TimeGrid` and interval-lane presentation, a Vietnamese validated form wrapper and authoritative goal-summary adapter. Server recurrence is never recreated in the browser. Successful event/record/plan creates update or close the saved form independently of a later read failure, avoiding duplicate create retries.

### Remaining UI and API boundaries

- Completely canceled series without a visible occurrence cannot be discovered through the current event range endpoint. Restoration works from any remaining occurrence of the series. Smallest future proposal: an owner-scoped paginated raw-series listing, including fully canceled series; no backend change was made here.
- Calendar uses stored event wall times and discloses zones. Current settings exposes timezone read-only. If cross-zone editing is later offered, the API range/filter contract and midnight-spanning display need a separate normalization review.
- Short/densely overlapping blocks can truncate text; labeled details expose full content. Week/month/tables scroll inside their containers on narrow screens. No drag/drop or arbitrary recurrence is claimed.
- Unsaved event-form overlap hints cover the currently loaded dates. Stored calendar conflicts are authoritative for the displayed range; a personal-event preview endpoint for an entire proposed recurrence does not exist. Registration plans do have an authoritative full-duration preview, bounded by the existing 366-day server range limit; longer combined series return a validation error rather than a fabricated preview.
- Goal detail retains a reusable summary card and repeats the page title; academic profile remains an inline form rather than a separate profile route. These are secondary layout refinements, not fake operations.
- Official file upload/parser and GPA/earned-credit/pass/prerequisite results remain unavailable pending verified sources. Plans are user-reported enrollment attestations only. No recovery email/background push was introduced.
- Physical touch devices, Safari/Firefox, screen-reader sessions and a full WCAG contrast audit remain future verification. Representative text/button colors and keyboard workflows were reviewed; do not interpret browser tests as universal compliance.

### Verification record

See the appended frontend audit entry in `../IMPLEMENTATION_LOG.md` for final command outcomes, exact scenario counts, issues found during QA and final screenshot evidence. Selected screenshots use only a separately created synthetic local account and are linked from the Vietnamese README.

Final successful runs: 18 live API browser scenarios across three viewports, 12 demo browser scenarios and 26 unit cases. Lint, strict type checking and production build passed. The final visual sweep captured 32 images with no document overflow/page exceptions; six selected images are retained with the documentation. API browser assertion timeout is ten seconds for cold local loading; retries remain disabled.
