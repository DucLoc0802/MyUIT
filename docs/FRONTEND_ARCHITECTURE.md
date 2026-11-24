# MyUIT frontend architecture

This document describes the implemented Phase 2.7 structure and Phase 3 Smart Campus extensions. The product remains a local-first Next.js PWA with a separately built Vite GIS frontend.

## Ownership

```text
frontend/src/
  app/                         Next routes, layout and ordered global CSS entry
  features/
    registration/              Registration orchestration, selection, previews and dialogs
    academic-planner/          Manual semester planning, course picker and attempt editor
    calendar/                  Calendar orchestration, views, teaching editors and ICS UI
    dashboard/                 Personal overview and upcoming activities
    course-catalog/            Catalog UI, curriculum browser and technology presentation
    learning-goals/            Goals, check-in, journal and goal calendar
    study-resources/           Resource browsing
    campus/                    Host iframe, bridge lifecycle, academic HUD and room links
    settings/                  Local settings, profile and backup UI
  shell/
    app-shell/                 Application provider, context contracts, layout and metadata
    navigation/                One route registry, icons, sidebar hints and Campus navigation
    glass-workspace/           Window lifecycle hook, route model, presentation and preference
    theme/                     Appearance, seasonal experience and release announcements
    pwa/                       Worker client, recovery UI and update-blocker hook
    time/                      Shared calendar clock hook
  components/ui/               Cross-feature controls, dialogs, labels and guide presentation
  domain/                      Pure calculations, scheduling, validation and domain types
  local-db/                    Existing IndexedDB implementation and repositories
  lib/                         Local API facade/handlers, backup and static-data infrastructure
  config/                      Application configuration
  static-data/                 Verified/generated academic datasets
  workers/                     Existing ICS and timetable worker entry points
```

## Dependency direction and public interfaces

Routes compose feature entry modules and the shell. Features call domain rules and the existing local API/repositories. Domain modules have no React, Next or presentation dependencies and perform no IndexedDB I/O. Existing type-only references to persistence DTOs remain structural contracts; they do not load storage at runtime or change stored schemas.

A feature's root modules are its explicit public entry points, including reusable UI, presentation helpers and the two shared stylesheet contracts (`academic-planner/semester-planner.css` and `calendar/calendar-features.css`). Subdirectories such as `components/`, `hooks/`, `model/` and `styles/` are private to that feature. Unrelated features must not import those internals. Use exact module imports; do not add an all-feature barrel.

`components/ui/index.tsx` implements existing shared application controls; it is not a barrel that eagerly imports every feature. Its existing application-aware modal behavior is retained. The global shell coordinates feature views through the same lazy `next/dynamic` boundaries. It does not own a second copy of their domain calculations.

`frontend/scripts/check-architecture.mjs` checks production imports: domain purity, infrastructure/presentation separation, private cross-feature imports, framework-independent GIS contracts and runtime import cycles. It is part of `npm run lint` and can also run as `npm --workspace frontend run check:architecture`. Framework metadata type imports are allowed in infrastructure. Tests are excluded from production dependency boundaries.

## Canonical types and catalog behavior

- `domain/academic/workspace.types.ts` owns `WorkspaceResponse` with its original response shape.
- `domain/academic/legacy-records.ts` owns legacy academic record contracts and the unchanged legacy attempt ID function.
- `domain/calendar/calendar-event.types.ts` owns `CalendarEvent`, `CalendarMetadata`, `EventKind`, `ImportedClass` and `PortalClass`.
- Demo fixtures only create sample data. A compatibility `DemoEvent` type alias remains there; production event types come from the domain.
- `shell/app-shell/app-state.ts` owns application context contracts. `shell/glass-workspace/workspace.model.ts` and its controller hook own transient window state; these are not persistence schemas.

Catalog filtering, context validation, ranking and pagination have one implementation in `domain/course-catalog/catalog.rules.ts`. The existing two output contracts intentionally differ: `searchCatalogRows` retains enriched browser-local rows and technology tags, while `searchCatalog` applies the existing public projection that omits source metadata. `catalog-source.ts` preserves the local contract through selective re-exports, not another search algorithm. Characterization tests retain exact pre-refactor output hashes across representative queries for both contracts.

## Registration, Planner and Calendar

Registration's entry composes toolbar, summary, course selection, timetable, status and dialogs. Its controller owns the same state/effects and dirty guards. Initial draft/source restoration is a separate application model. LT/TH relationships, confirmations, revision checks and persistence continue through the original domain/repository code.

The manual-first Planner separates its controller, semester content, catalog picker, attempt editor, summary presentation and small constructors. No automatic plan generation or credit/GPA rule change was introduced.

Calendar separates its controller, toolbar/status, existing view adapters, cancelled sessions, teaching details, series editor and dialogs. `domain/calendar/local-calendar.ts` remains the authoritative expansion path used by the local API. The Campus HUD consumes those expanded events; it does not infer a second recurrence schedule or treat provisional plans as teaching events.

## IndexedDB and local API

`local-db/database.ts`, `types.ts` and `repositories/` retain the existing database identity `myuit_local_v1`, version 1, stores, transaction behavior and record schemas. Architecture changes require no data migration. Backup/restore formats and source records remain unchanged.

`lib/local-api.ts` preserves `handleLocalApi(path, method = 'GET', body?)`. Its router parses the request once and delegates to workspace, catalog, events, goals, imports and registration handlers. A private sentinel distinguishes an unmatched handler from a valid response. Existing errors and repository transactions propagate unchanged. This is browser-local function dispatch, not HTTP and not a Next API route.

## Mobile Calendar and Campus (Phase 4.1)

Calendar selects Day below 768 CSS pixels and Week on larger screens. An explicit date in the route still selects Day. A view selected by the user survives viewport changes. Mobile Day renders expanded teaching and activity events from the existing Calendar workspace. It separates all-day items and groups timed events at noon and 17:45. Cards display saved clock times, distinct labels for exams and deadlines, conflicts and the currently active session, where the source supplies the required information. A stable hash of the course identity assigns one of five theme-dependent accents.

The Room Badge preserves the saved location string. Its link appears after the existing Campus location resolver confirms a room or supported alias and MyUIT confirms online reachability. It calls the existing campus route and bridge. An offline session displays room text without requesting the GIS dataset. The weekly portrait timetable keeps a scrollable table, a compact sticky period column, and sticky weekday headers. The current weekday is brought into view on the current week. Existing period spans and collisions continue to use the common academic grid.

The UIT Academic Affairs room schedule publishes ten reference periods: 07:30–08:15, 08:15–09:00, 09:00–09:45, 10:00–10:45, 10:45–11:30, 13:00–13:45, 13:45–14:30, 14:30–15:15, 15:30–16:15 and 16:15–17:00. A dated public UMS room-use view also shows 10:00 and 10:45 for periods 4 and 5. The portal screenshot described in the Phase 4.1 request shows 09:55 and 10:40. The repository reference shows 10:05 and 10:55 for these starts. Applying replacements requires the complete timetable for the term or cohort represented by the screenshot. [UIT Academic Affairs room schedule](https://daa.uit.edu.vn/lichphong), [UIT UMS room-use view](https://portal.uit.edu.vn/lich-phong?d=20260615)

`academic-periods.ts` therefore retains the current grid and manual timetable fallback. The ICS parser, recurring event expansion, conflict logic and stored event times retain their established paths. The Day view reads its times directly from the event records. Manual scheduling and the weekly grid continue using the shared academic period definitions.

In embedded iMap, narrow portrait or short touch-first landscape uses a single expandable Campus utilities menu with six existing actions. Escape restores focus and clicking outside the menu closes it. A mobile initial viewpoint fits more campus area, using the same renderer, search, room focus and navigation. Host header and Dock spacing honor safe-area insets. HUD and Glass bound their content using the dynamic viewport, while standalone academic pages retain their existing shells.

The Phase 4.1 Playwright suite covers 320, 360, 375, 390, 412, 430, 768, 1024 and 1440 CSS pixels across light and dark for ten academic route states, plus short viewport Notebook editing, portrait and landscape utility interaction and offline Calendar room text. Tests and screenshots use isolated Chromium profiles with synthetic data. Physical devices, software keyboard resizing and iOS safe-area rendering require separate verification.

## Campus, Glass and build boundaries

The host Campus feature owns the iframe lifecycle, readiness, room focus and HUD. The shell owns navigation and the single-tool Glass controller, including minimize/restore, URL synchronization and unsaved-work protection. Navigation UI is separated from the map bridge. Changing tools keeps the same iframe and renderer.

`integrations/campus-gis/` retains the Vite/React 18 renderer, search, floor maps, graph and panorama viewer. `shared/` retains the cross-runtime location/message contracts. Core source data stays in `assets/campus/`; no duplicate room registry is introduced. Next/React 19 never imports the GIS renderer into its component tree.

The existing build still runs GIS before Next, serves it under `/gis/` with hashed dataset URLs, and finalizes/synchronizes the versioned worker artifact. No GIS data/model/panorama is added to default PWA precache. Existing dynamic course/goal URLs remain; static export and new backend routes are out of scope.

## Styles and generated data

`app/globals.css` is an ordered composition entry. Global tokens/base styles live in `styles/`; shared controls in `components/ui/`; shell and feature styles live with their owners. The 25 extracted modules preserve every original rule and their exact order, specificity, media queries and late overrides. They remain centrally imported where required to preserve the existing cascade. Cross-cutting responsive rules remain global intentionally; this phase does not replace the CSS framework or force CSS Modules.

Generated `static-data/teaching-plans.ts` remains generated by `scripts/generate-teaching-plans.mjs`. Do not hand-edit it or split it as if it were a UI component. Verified static datasets and generated exports are preserved.

## Smart Campus (Phase 3)

`features/campus/campus-services.tsx` owns the directory for the direct route `/campus-services` and the embedded iMap toolbar action. Existing scope and room actions are preserved. `/campus-day` redirects to `/calendar` and preserves an existing valid ISO date. The workspace registry omits the retired entry.

### Campus presentation harmonization (Phase 3.5)

The Học tập Dock entry opens the `study` Glass module. The standalone fallback is `/study`. The tabs are Công việc (default), Mục tiêu, Ghi chú and Tài liệu. Goals and Resources use their public feature views. The panels share a content scroller and stay mounted across tab switches. Glass retains selected tabs on minimize and resize and uses its existing update and close guards for drafts and pending writes. Registration and academic planning retain their own routes and module IDs.

Study presentation switches according to the workspace container width. At 760 CSS pixels and above, Tasks uses a creation panel beside the status-filtered queue and Notebook keeps the date index alongside the reading pane. Smaller containers expose a collapsible creation panel and a list-to-detail navigation pattern. The creation form stays mounted while collapsed. Task counts and card accents are derived from the existing status function. Source cards and the reading pane share the existing notebook selection and period filters. Export uses the same serializers behind scope-specific popovers.

`StudyRepository` uses the `study_tasks` and `study_notes` stores added by IndexedDB upgrade 2 inside `myuit_local_v1`. A task may have a due date and a deadline requires one. Dates use Gregorian date keys in `Asia/Ho_Chi_Minh`. An incomplete task becomes overdue after its due day ends. Progress is a manual integer from 0 to 99, while explicit completion sets 100 and stores the completion timestamp. Reopening restores the prior unfinished value. Backup payload 2 includes both stores and validates their contents before transactional restore. A payload 1 restore preserves study stores that are absent from the older file. The TXT backup envelope remains the same.

The Notebook merges personal records, nonempty task notes, and nonempty goal journal entries in memory. Timeline keys come from note creation dates or the original goal journal date. Source IDs allow drill-in, and edits remain with the originating feature. Browser downloads serialize one note or the selected day, Monday–Sunday week, or month as UTF-8 TXT with BOM or Markdown. The Activity Calendar projects dated tasks for the displayed period and keeps completed history visible. The HUD projects outstanding dated tasks with separate due-today and overdue logic. Both read canonical task records, and the existing timed activity and ICS recurrence models are unaffected.

### Homepage presentation and interaction

The current AppShell delegates home and explicit campus links to the CampusWorkspace only when the effective mode is Map. Overview reuses the pre-GIS AppShell lineage (see `5652f1e:frontend/src/components/app-shell.tsx`) and the Dashboard used by `/dashboard`. Its tools use regular routes, including `/study`, preserving the root academic providers and sidebar preference. The versioned `myuit.home-presentation.v1` preference defaults to Map. Direct `/campus-map` and room links enter Map temporarily without changing the saved preference. Switching away from Map unmounts the iframe and workspace after checking for drafts and local writes. The validated bridge can restore its last session camera/path snapshot on the next mount.

`shared/interaction-motion.css` defines timing and easing for both documents. Shell CSS handles Radix sidebar and dialog presentation. Glass entrance and resize use compositor transforms via the Web Animations API. Approved close/minimize waits for animation completion and makes the exiting region inert. A new launch cancels a pending exit. Reduced motion skips the Web Animations path and sets shared CSS durations to zero. Hover emphasis uses surface/border feedback where input hardware supports hover. Press and focus remain available on touch and keyboard. Static informational cards, passive map surfaces and disabled actions sit outside shared action feedback.

Seasonal chrome uses fixed particle positions and existing preferences. Glass snow is limited to its header and side rails; Overview also uses the established page background layer. Map view has no full-canvas snowfall. The provider already suppresses falling particles in hidden documents and reduced-motion sessions.

The two public author entries and email live in `frontend/src/config/author-credits.ts`. Both shells open the same compact Radix dialog from their navigation. The standalone `/authors` route uses the same content.

`campus-academics.ts` selects actual expanded teaching occurrences. Today means overlap with the profile-timezone day, including overnight sessions; active means a known timed interval containing now. Upcoming means the first future start. It does not generate recurrence or turn tentative registration plans into classes. `campus-teaching.presentation.ts` owns Vietnamese state/date/time labels, exact course-code de-duplication and honest missing-room/end-time fallbacks. `TeachingSummary` and `NextClassCard` are shared by the homepage HUD and compact Calendar Glass. Future-date cards live outside the today section; today counts include finished classes while the visible queue contains remaining classes. Deadline chips count today's incomplete exams/deadlines, independently of the future deadline queue. The bounded preview horizon is 62 days.

`features/campus/styles/academic-hud.css` owns HUD hierarchy and its single scrolling body. Calendar uses the same presentation inside the existing Glass content scroller, with no nested summary scroller. Calendar, goals and deadlines use blue, teal and amber respectively. Semantic labels accompany color. Mobile uses a bounded bottom sheet above navigation; desktop retains a narrow map-side panel. Long titles wrap and touch actions remain at least 44px on mobile.

`shared/campus-visual.css` contains framework-independent light/dark HSL tokens, typography, radii, focus and shadows. Next imports it from `app/globals.css`; Vite imports the same static stylesheet from its own entry. `integrations/campus-gis/src/integration/harmonized.css` maps those tokens only in embedded mode and styles native toolbar, search, dialogs, sheets, directions and panorama error surfaces. React 18 GIS and React 19 Next remain separate runtimes; no native component is imported into Next. Native utility selection minimizes the current Glass tool without discarding it. The HUD is hidden while a native utility or location panel is open so it cannot obscure the panel heading. Programmatic focus sets selection immediately; clearing the room through host history resets selection without requiring a camera event. Restoring an already-current native route does not leave stale route-notification suppression.

`WinterChromeSnow` uses the existing seasonal provider and version-1 preferences. It puts a static frost edge and CSS-animated particles in visible chrome, including sidebar, header, Dock, HUD and Glass rails. A logo hat and static dock frost make the enabled season visible. No snowfall layer covers the campus canvas. Decorations are aria-hidden, pointer-transparent and bounded to a 14px strip; reduced motion, hidden documents and the existing snowfall option suppress animated particles. Ordinary academic pages retain the existing background snow/mascot behavior. No new timer, rendering loop, dependency, schema or seasonal setting is introduced.

Phase 3.5 tests live in `campus-teaching.presentation.test.ts` and `e2e-local/campus-harmonization.spec.ts`. The browser suite covers empty/import paths, real dates, active/later-today labels, room navigation, counters/actions, native utility lifecycle, cross-document tokens/focus, real seasonal settings/reduced motion and seven viewport widths in both themes. Visual evidence is kept in ignored `.tools/phase35/visual-before` and `visual-after`; validation results and limitations are recorded in `docs/IMPLEMENTATION_LOG.md`.

### Service/location ownership

The embedded toolbar sends a validated `OPEN_CAMPUS_SERVICES` message to MyUIT. MyUIT opens its existing Services Glass panel, or a regular modal when Glass is disabled, and sends the toolbar its open state. Both routes reuse the existing room-focus command and preserve the same iframe. Standalone iMap hides the host-only action.

`services/service-registry.ts` contains four small semantic service records, aliases, category labels and explicit references to supplied GIS records. It is not a second room database. Verified source mappings are Student Affairs A101 (34), Undergraduate Training A102 (43), Health A103 (36), and ambiguous Finance A111 (54)/A113 (23), all building A, floor 1. Finance retains both options and does not assert which room accepts tuition procedures. Verification means agreement with the supplied dataset, not an external confirmation of current public services, hours or staff.

To add a service, inspect `assets/campus/rooms.json` and the relevant hotspot records, then record the exact ID, name, building, floor and source description. `verifiedServiceRooms` checks all five at runtime and requires a unique match. Missing, mismatched or unverified references cannot enable a location action. Keep multiple plausible locations explicit. Do not infer office hours, contact details or procedural responsibilities from a room name.

`campus-locations.ts` lazily reads the existing versioned GIS manifest and rooms URL, sharing one Promise across Campus tools. The browser receives the same authoritative data as the iframe; no copied full dataset is bundled into Next. Two legacy parking records with empty floor values are normalized to unknown floor, never a fabricated floor number. Failed reads can be retried and do not hide the academic timeline.

### Native directions and lifecycle

Version-1 protocol extensions `SHOW_ROUTE` and `ROUTE_RESULT` are bounded/schema-validated; existing messages remain valid. Both endpoints validate same-origin and the expected parent/iframe source. Responses are matched by request ID. `/campus-map?room=B4.10` remains supported; an optional `from` identifies a requested segment and survives direct load/refresh.

The Vite-only `integration/route-command.ts` validates room/gate availability and delegates to `getDirectionPath.ts`, the original native algorithm extracted without UI notifications. The existing `getDirection.ts` entry wraps that same engine and preserves native toast behavior. This also lets clean frontend unit tests exercise the pure engine before the independently built GIS installs its React/UI dependencies. It populates the existing native source/destination controls and path rendering only when a graph path exists. Missing gates, disconnected graph, unknown rooms and identical destinations return explicit statuses. Next imports no runtime GIS renderer or second graph engine. No walking distances/times, route optimization or device positioning are introduced.

HUD keeps a compact bounded scroll area, current teaching/goal/deadline awareness and two entry actions; it is absent while a detailed tool is visible. Calendar range reloads occur on local data changes, timezone/day changes or retry, while the minute clock updates time awareness. Ordinary tool transitions retain the iframe/model.

### Mobile and offline boundaries

On mobile, the native GIS toolbar becomes a horizontal row above the anchored Glass sheet. Existing sheet scrolling, titlebar actions and safe-area padding remain; no drag gestures/library are added. Input sizing and tap targets are adjusted without an invisible blocking backdrop. Reduced-motion/seasonal/theme behavior remains in the existing shell. Chromium viewport and CDP touch checks do not constitute physical-device validation.

The offline academic precache includes the standalone services directory and the MyUIT campus route for its academic fallback. The directory keeps its bundled categories and descriptions available, and defers room lookup until the origin is reachable. The iMap application, model, GIS datasets and panorama remain online-only. The existing repository had no dedicated offline GIS package workflow or cache namespace.

### Overlay handoff and connectivity-aware shell

The floating navigation and Authors dialog share one overlay selection in each shell. The drawer keeps its exit animation, while its backdrop leaves on handoff and its exiting content becomes inert. The Authors portal owns the dimming and focus trap. Dismissal restores the persistent sidebar action or the floating drawer toggle.

`ConnectivityProvider` verifies live MyUIT reachability with a bounded same-origin text request. The worker sends this request directly to the network with HTTP caching disabled. The response has to match the expected content type and marker. Browser offline events revoke map availability immediately. Recent successes tolerate one failed check, with retry backoff and checks on foreground transitions.

The root shell applies reachability independently of the stored home preference. It starts with academic content while checking and avoids changing the active shell after the user starts interacting. Network loss removes the GIS iframe. The active Glass feature remains mounted while a draft or IndexedDB write is protected. After resolution, the shell opens the matching academic route when available. Study also carries the selected tab. Recovery enables an explicit return to Map. iMap resource errors keep a retry and an academic exit available independently of the reachability decision.

The root service worker validates current-build document responses and common static asset content types. Offline academic link navigation uses cached full documents. React Server Component requests stay network-based and reject a different build or response type. Failed worker installation preserves the active application cache. The existing dirty-state, explicit activation and multi-tab guards remain in place.

Run `npm --workspace frontend run test:e2e:phase3` against the configured 3411 production preview, in addition to the existing regression suites. Nearby Campus tests cover service source references, calendar/ICS edge cases, native graph delegation and the extended protocol.

## Adding and testing a feature

1. Put route composition in `app/` and the view in the feature's root public module.
2. Keep presentation components/hooks/models inside that feature; expose only interfaces another feature actually needs.
3. Put pure shared rules/types in `domain/`. Use existing local API/repositories for persistence; do not add storage schemas without a separate migration requirement.
4. Add scoped styles while reviewing the ordered global cascade.
5. Place unit tests near their subject. `npm test` discovers every `src/**/*.test.ts` through the portable Node runner.
6. Run lint (including boundaries/cycles), typecheck, relevant browser tests and production build.

From the repository root:

```text
npm run lint
npm run typecheck
npm test
npm run build
npm run verify:frontend-source
npm --workspace frontend run test:e2e:phase2-regression
npm --workspace frontend run test:e2e:glass
npm --workspace frontend run test:e2e:phase2-gis
```

Inspect Playwright configs first. Phase 2 suites use an explicitly started local server on 3411; the Campus suite supports `MYUIT_TEST_BASE_URL` with `MYUIT_TEST_SERVER=1`. Use separate browser profiles. Never reset the owner's real browser data to satisfy a test. The source verifier reports untracked source separately from a successful candidate build; neither a local build nor this refactor certifies a Vercel deployment.
