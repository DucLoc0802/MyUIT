# Personal evening schedule and developer attribution

## Evening ownership and scope

The unified personal Week/Day timetable places evening directly below its ten reference periods and any needed integrated break slots. Week uses seven actual date columns; Day uses the selected date. Registration Planner remains an undated Monday–Saturday semester grid. No separate full-calendar mode or outside-event section remains.

## Two-row presentation

Events starting at/after 18:00 or crossing beyond it appear once in evening with their exact actual clocks. An event ending at 18:00 stays in daytime. Two visible rows share the daytime columns, 100px axis and horizontal scroller. The week minimum width is 1080px to preserve readable seven-day columns; Day uses 340px. A subtle blue separator/header identifies the region without numbered periods or hourly axis ticks.

TimetableEventCard shares TimetableCard and the approved UniversityClassCard. Personal cards are dark teal, manual classes navy, imported lecture/practice navy/purple; titles and actual personal-event clocks are centered. Overflow opens all events of that date, preserving complete selectable details. Empty evening cells and the header add button open the existing form, requiring freely entered actual clocks. No untimed records or Learning Goal connections are introduced. Sunday is a normal visible column.

## Reusable footer configuration

AppFooter sits after main content in the application shell, outside every timetable scroller. Removed the planner-specific footer-hiding rule. Its normal document flow and the existing flex-column layout keep it after short/long content without covering activities. Existing responsive footer styles wrap its attribution/disclaimer on narrow screens. Login/register retain their separate authentication layout.

Configure `frontend/src/config/developer.ts`:

- `ownerName`: currently `DuckLock`, supplied through a separate workspace configuration edit on 2026-10-19; the original evening implementation used an explicit placeholder.
- `githubUrl`: empty by default; a valid absolute HTTP(S) URL enables the GitHub link/icon.
- `portfolioUrl`: empty by default; a valid absolute HTTP(S) URL links the owner name.

Malformed, relative and executable-protocol URLs do not create links. No personal name/link was invented by the evening implementation. The year follows the application's current local date, preserving server/client hydration consistency and existing date updates. Separate workspace edits during the 2026-10-19 density task changed the footer copy to `Dự án cá nhân · Hỗ trợ sinh viên UIT trong học tập` and its accessible name to `Thông tin MyUIT`; those edits are preserved. Attribution still uses the central configuration. Browser geometry checks identify the semantic footer rather than depending on the former accessible wording.

## Historical implementation and acceptance (superseded presentation)

Production additions: `components/{evening-schedule,app-footer}.tsx`, `components/evening-schedule.css`, `lib/evening-schedule.ts` and `config/developer.ts`. Integration updates: `calendar-view.tsx`, `personal-timetable.tsx`, `time-grid.tsx`, `app-shell.tsx`, global CSS and the planner's obsolete footer-hiding CSS. Added pure-rule and real-API browser acceptance; existing personal-timetable/lifecycle assertions now locate evening records in their dedicated section while retaining persistence and source-detail checks.

Acceptance covers zero/one/two/overflow activities, half-open boundary/crossing ownership, real-time editing/reload, expanded recurring dates, independent goal history, both column alignments, unchanged day/month views and footer presence after content on all main routes. The attribution unit case checks optional URL protocols without contacting external sites. Actual executed outcomes belong in the implementation log.

Historical browser evidence (before the unified Calendar):

- [Personal academic view and evening section](screenshots/evening-academic-desktop.png)
- [Full weekly evening section](screenshots/evening-full-desktop.png)
- [Mobile evening section](screenshots/evening-mobile.png)
- [Mobile attribution footer](screenshots/attribution-footer-mobile.png)

No dependencies, backend/API/schema changes or university integration were introduced. Physical devices, other browser engines and a complete accessibility audit remain separate validation.
