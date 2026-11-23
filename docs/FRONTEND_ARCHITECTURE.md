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

## Campus, Glass and build boundaries

The host Campus feature owns the iframe lifecycle, readiness, room focus and HUD. The shell owns navigation and the single-tool Glass controller, including minimize/restore, URL synchronization and unsaved-work protection. Navigation UI is separated from the map bridge. Changing tools keeps the same iframe and renderer.

`integrations/campus-gis/` retains the Vite/React 18 renderer, search, floor maps, graph and panorama viewer. `shared/` retains the cross-runtime location/message contracts. Core source data stays in `assets/campus/`; no duplicate room registry is introduced. Next/React 19 never imports the GIS renderer into its component tree.

The existing build still runs GIS before Next, serves it under `/gis/` with hashed dataset URLs, and finalizes/synchronizes the versioned worker artifact. No GIS data/model/panorama is added to default PWA precache. Existing dynamic course/goal URLs remain; static export and new backend routes are out of scope.

## Styles and generated data

`app/globals.css` is an ordered composition entry. Global tokens/base styles live in `styles/`; shared controls in `components/ui/`; shell and feature styles live with their owners. The 25 extracted modules preserve every original rule and their exact order, specificity, media queries and late overrides. They remain centrally imported where required to preserve the existing cascade. Cross-cutting responsive rules remain global intentionally; this phase does not replace the CSS framework or force CSS Modules.

Generated `static-data/teaching-plans.ts` remains generated by `scripts/generate-teaching-plans.mjs`. Do not hand-edit it or split it as if it were a UI component. Verified static datasets and generated exports are preserved.

## Smart Campus (Phase 3)

`features/campus/campus-services.tsx` and `campus-day.tsx` are public entries, available both as direct routes and as lazy tools in the existing Glass controller. They do not create a second window manager. Room actions minimize the current tool without discarding its state; location changes and minimization use one host history entry so Back restores the tool. Replacing protected academic work still uses the existing dirty guard.

### Campus presentation harmonization (Phase 3.5)

`campus-academics.ts` selects actual expanded teaching occurrences. Today means overlap with the profile-timezone day, including overnight sessions; active means a known timed interval containing now. Upcoming means the first future start. It does not generate recurrence or turn tentative registration plans into classes. `campus-teaching.presentation.ts` owns Vietnamese state/date/time labels, exact course-code de-duplication and honest missing-room/end-time fallbacks. `TeachingSummary` and `NextClassCard` are shared by the homepage HUD and compact Calendar Glass. Future-date cards live outside the today section; today counts include finished classes while the visible queue contains remaining classes. Deadline chips count today's incomplete exams/deadlines, independently of the future deadline queue. The bounded preview horizon is 62 days.

`features/campus/styles/academic-hud.css` owns HUD hierarchy and its single scrolling body. Calendar uses the same presentation inside the existing Glass content scroller, with no nested summary scroller. Calendar, goals, deadlines and campus-service shortcuts use blue, teal, amber and indigo respectively. Semantic labels accompany color. Mobile uses a bounded bottom sheet above navigation; desktop retains a narrow map-side panel. Long titles wrap and touch actions remain at least 44px on mobile.

`shared/campus-visual.css` contains framework-independent light/dark HSL tokens, typography, radii, focus and shadows. Next imports it from `app/globals.css`; Vite imports the same static stylesheet from its own entry. `integrations/campus-gis/src/integration/harmonized.css` maps those tokens only in embedded mode and styles native toolbar, search, dialogs, sheets, directions and panorama error surfaces. React 18 GIS and React 19 Next remain separate runtimes; no native component is imported into Next. Native utility selection minimizes the current Glass tool without discarding it. The HUD is hidden while a native utility or location panel is open so it cannot obscure the panel heading. Programmatic focus sets selection immediately; clearing the room through host history resets selection without requiring a camera event. Restoring an already-current native route does not leave stale route-notification suppression.

`WinterChromeSnow` uses the existing seasonal provider and version-1 preferences. It puts a static frost edge and at most four CSS-animated particles in each visible chrome surface: campus header plus HUD or Glass titlebar (at most eight particles). A logo hat and static dock frost make the enabled season visible. No snowfall layer covers the campus canvas. Decorations are aria-hidden, pointer-transparent and bounded to a 14px strip; reduced motion, hidden documents and the existing snowfall option suppress animated particles. Ordinary academic pages retain the existing background snow/mascot behavior. No new timer, rendering loop, dependency, schema or seasonal setting is introduced.

Phase 3.5 tests live in `campus-teaching.presentation.test.ts` and `e2e-local/campus-harmonization.spec.ts`. The browser suite covers empty/import paths, real dates, active/later-today labels, room navigation, counters/actions, native utility lifecycle, cross-document tokens/focus, real seasonal settings/reduced motion and seven viewport widths in both themes. Visual evidence is kept in ignored `.tools/phase35/visual-before` and `visual-after`; validation results and limitations are recorded in `docs/IMPLEMENTATION_LOG.md`.

### Service/location ownership

`services/service-registry.ts` contains four small semantic service records, aliases, category labels and explicit references to supplied GIS records. It is not a second room database. Verified source mappings are Student Affairs A101 (34), Undergraduate Training A102 (43), Health A103 (36), and ambiguous Finance A111 (54)/A113 (23), all building A, floor 1. Finance retains both options and does not assert which room accepts tuition procedures. Verification means agreement with the supplied dataset, not an external confirmation of current public services, hours or staff.

To add a service, inspect `assets/campus/rooms.json` and the relevant hotspot records, then record the exact ID, name, building, floor and source description. `verifiedServiceRooms` checks all five at runtime and requires a unique match. Missing, mismatched or unverified references cannot enable a location action. Keep multiple plausible locations explicit. Do not infer office hours, contact details or procedural responsibilities from a room name.

`campus-locations.ts` lazily reads the existing versioned GIS manifest and rooms URL, sharing one Promise across Campus tools. The browser receives the same authoritative data as the iframe; no copied full dataset is bundled into Next. Two legacy parking records with empty floor values are normalized to unknown floor, never a fabricated floor number. Failed reads can be retried and do not hide the academic timeline.

### Campus Day data and journey semantics

`campus-day/use-campus-day.ts` reads the existing local `/events` facade over a day range with adjacent-day padding for timezone/overnight boundaries. That facade uses the established Calendar expansion and linked-occurrence deduplication. The hook subscribes to local event/import/registration changes and does not navigate or mutate the Calendar view's week/month state. Its current/next computation uses the existing minute clock; it does not reload the range every minute.

`campus-day.model.ts` orders actual expanded occurrences by instant in the profile timezone, preserves classes, personal activities, exams, deadlines, all-day events, exceptions and modified sessions, and marks overlapping timed events. Tentative plans never generate sessions. Room resolution reuses `shared/campus-location.ts`, including existing verified aliases. Unknown/off-campus text remains unchanged without a synthetic map destination.

The journey is an ordered list of recognized timed places, not a claimed connected route. Consecutive same-room sessions may share a stop while retaining every session/time. Deadlines and all-day events do not become timed physical visits. Overlaps or intervening unknown activities prevent an automatic adjacent travel suggestion. Each place can still be opened individually.

### Native directions and lifecycle

Version-1 protocol extensions `SHOW_ROUTE` and `ROUTE_RESULT` are bounded/schema-validated; existing messages remain valid. Both endpoints validate same-origin and the expected parent/iframe source. Responses are matched by request ID. `/campus-map?room=B4.10` remains supported; an optional `from` identifies a requested segment and survives direct load/refresh.

The Vite-only `integration/route-command.ts` validates room/gate availability and delegates to `getDirectionPath.ts`, the original native algorithm extracted without UI notifications. The existing `getDirection.ts` entry wraps that same engine and preserves native toast behavior. This also lets clean frontend unit tests exercise the pure engine before the independently built GIS installs its React/UI dependencies. It populates the existing native source/destination controls and path rendering only when a graph path exists. Missing gates, disconnected graph, unknown rooms and identical destinations return explicit statuses. Next imports no runtime GIS renderer or second graph engine. No walking distances/times, route optimization or device positioning are introduced.

HUD keeps a compact bounded scroll area, current teaching/goal/deadline awareness and two entry actions; it is absent while a detailed tool is visible. Calendar range reloads occur on local data changes, timezone/day changes or retry, while the minute clock updates time awareness. Ordinary tool transitions retain the iframe/model.

### Mobile and offline boundaries

On mobile, the native GIS toolbar becomes a horizontal row above the anchored Glass sheet. Existing sheet scrolling, titlebar actions and safe-area padding remain; no drag gestures/library are added. Input sizing and tap targets are adjusted without an invisible blocking backdrop. Reduced-motion/seasonal/theme behavior remains in the existing shell. Chromium viewport and CDP touch checks do not constitute physical-device validation.

The two new application pages join core PWA precache; GIS model, JSON and panorama do not. Campus Day's stored academic data remains local. Offline location lookup may be unavailable until a later GIS offline package feature; the UI reports this while retaining the timeline. Phase 4 package management is not implemented here.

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
