# Dark Navy appearance

## Architecture and persistence

Appearance is a browser-local UI preference, independent of authenticated business data. Settings offers Sáng, Tối and Theo hệ thống with system as the default. The description explicitly states the browser scope and signed-out behavior. This follows the existing sidebar preference convention; no new theme library, API field, database migration, export field or account write is needed. Login/logout and account changes retain the device preference.

`appearance.ts` validates stored values, resolves the OS scheme and provides a synchronous head bootstrap. It sets `data-appearance` (preference) and `data-theme` (resolved light/dark) on html before the body is painted. The existing root hydration-warning suppression covers these attributes. A small provider and Settings use `useSyncExternalStore` with a stable server snapshot. Media-query changes update system mode live; storage events synchronize open tabs. Initial subscription rereads storage to cover another tab writing between bootstrap and hydration. Blocked storage still allows the current document to switch, but cannot preserve that selection after reload. Unknown stored values fall back to system.

Theme styles inherit from html, including Radix portals outside the main content. No DOM-wide inversion, image filter, per-component color conditional or new animation is used. Native controls and scrollbars use `color-scheme`. Existing reduced-motion support remains.

## Palette and components

Dark page #0B1220; sidebar/header #101B2E; cards #111E32; elevated sections #182941; hover #223754; dividers #2D4561; inputs #101D31. Primary text #EAF2FF, secondary #AFC0D7 and accent/focus #7BA8FF. Primary actions use #295EDB. Hover uses #3169E5 rather than the brighter suggested #3772F5 so white labels retain AA contrast. Outline/input borders use #54779F for 3:1 boundary contrast against card/input surfaces.

Success remains green (#1D684F / #12352D / #86E0B2), warning amber (#3A2B17 / #FFC974) and danger red (#3E2028 / #FFA3A3, solid #B92C41). Ghost, outline, tonal, loading, pressed and disabled behavior retain the shared hierarchy. Disabled input text has an explicit readable token; only unavailable buttons retain reduced emphasis. The original UIT logo asset and its colors are untouched; a small pale backing makes the blue mark readable on navy.

Shared controls, labels, badges, navigation, forms, native select/date/time inputs, tables, tabs, switches, errors, toasts, tooltips and portal surfaces are covered. The light palette and layout are retained, with explicit `color-scheme: light`. A transparent academic profile header restores the approved navy banner where the existing generic panel-header surface had masked it. Dark styles are scoped to `:root[data-theme='dark']` and use semantic variables to override page-specific fixed light surfaces.

## Page adaptations

- Overview: elevated hero/header, inset quote, tonal event counts, orange streaks.
- Calendar: navy grid/period axis, elevated weekday headers, neutral empty cells and dark native picker. Lecture #17365F, practice #49306F and personal event #14566A have visible category borders. Month chips and evening sections retain the same categories.
- Registration: dark metadata/search/course rows, blue selected classes, green ready/credit states, amber incomplete/unsaved states and distinct LT/TH preview blocks. No selection, confirmation or credit interpretation changed.
- Catalog: dark search/filter/select/list/detail surfaces with existing selected states and no new document/PDF features.
- Academic: profile #173A68 stays separate from ordinary cards; first-semester #123E3C/#86E0C2 and second-semester #423016/#FFC974 remain independent of actual/projected grades. Dark tables, profile editor/major popover, course picker and GPA summary retain all formulas and fields.
- Goals: dark cards, orange streaks, solid green check-in, tonal utilities, red/amber/green assessment and blue unrated attendance. Existing today/missed/future/outside-range and lifecycle rules are unchanged.
- Settings/authentication: appearance selection, genuine persisted reminder switches, exports, deletion confirmations and auth forms all use the theme. Exports remain theme-independent.

## Validation and limits

Actual commands and outcomes are in the [implementation log](../IMPLEMENTATION_LOG.md). Browser theme tests use explicitly synthetic intercepted API responses to render populated account workspaces without touching the database. They verify rendering and UI contracts, not real authentication or PostgreSQL persistence. Existing demo functional tests run unchanged in light/dark desktop/mobile contexts. No real user records are deleted; deletion tests open and cancel confirmation only.

Browser review covers 1440px, 1366px, 820px and 390px in both appearances, including goal/date/profile portals, native controls, authentication and export/download UI. Targeted visible-surface checks detect large unintended near-white patches. Preference tests cover reload, direct nested routes, prepaint attributes, OS changes, cross-tab changes/removal/clear and storage failure, with hydration/runtime errors monitored. Physical devices, Firefox/Safari and formal accessibility certification are outside this verification.

Current captures use `screenshots/dark-navy-*` filenames. Representative references:

- [Desktop dark Academic Planner](screenshots/dark-navy-desktop-dark--academic.png), [desktop dark Registration](screenshots/dark-navy-desktop-dark--registration-plans.png).
- [Desktop dark notes](screenshots/dark-navy-desktop-dark-notes.png), [mobile dark notes](screenshots/dark-navy-mobile-dark-notes.png).
- [Mobile dark Calendar](screenshots/dark-navy-mobile-dark--calendar.png), [mobile dark Settings](screenshots/dark-navy-mobile-dark--settings.png).
- [Desktop light Academic Planner](screenshots/dark-navy-desktop-light--academic.png), [mobile light Settings](screenshots/dark-navy-mobile-light--settings.png).

Reproduce with `npm run test:e2e:theme` (API-mode UI with intercepted synthetic responses, port 3200) and `npm run test:e2e:appearance` (existing in-memory demo regressions under light/dark, port 3100). Run these sequentially because both Next dev configurations share the generated frontend build directory. They require the installed Playwright Chromium browser. Neither suite substitutes for `npm run test:integration` against a running local PostgreSQL service.

`npm run test:e2e:theme:api` runs existing auth/settings and goal-completion regressions in dark desktop/mobile contexts against a real local API. Its frontend defaults to port 3200; `THEME_API_BASE_URL` can target an already running frontend instead. The API's `WEB_ORIGIN` must match that browser origin exactly, and the frontend's `API_ORIGIN` must point to that API. This task used an isolated source snapshot on 3200 with a temporary actual API on 3301, configured for that origin, preserving the owner's 3000/3001 services and their security policy. No origin check was bypassed.

Targeted normal-text contrast ratios: primary text/card 14.85:1, secondary/card 9.03:1, disabled-input text 7.13:1, white/primary 5.65:1, white/primary-hover 4.90:1, white/success 6.68:1, white/destructive 6.00:1, white/selected amber 6.56:1, orange streak/card 9.48:1, low/medium/high assessment 7.64 / 9.01 / 8.47:1, teal/amber semester headers 7.56 / 8.32:1. Input border/input is 3.64:1 and focus/card 7.08:1. Decorative dividers use subtler contrast; disabled buttons remain semantically unavailable.

Executed results:

| Check                                                         | Result                                               |
| ------------------------------------------------------------- | ---------------------------------------------------- |
| Root lint, strict typecheck, production build and formatting  | Passed                                               |
| Backend / frontend units                                      | 50/50 and 54/54                                      |
| Theme preference and four-width visual suite                  | 6/6; expanded navigation preference case also passed |
| Focused navy-profile restoration, both themes and four widths | 1/1                                                  |
| Existing functional demo cases in both appearances            | 24/24                                                |
| Real API dark desktop/mobile auth/settings and goal lifecycle | 4/4                                                  |
| Selected actual PostgreSQL HTTP integration                   | 3/3                                                  |

The database was reachable through its configured `localhost` endpoint; an earlier IPv4-only probe was corrected before the actual integration/browser runs. Integration accounts were cleaned by captured IDs; browser-created accounts/records are synthetic. The original 3000/3001 services were preserved. Full historical HTTP/browser suites, real data deletion, Firefox/Safari and physical devices were not exercised. Account-backed Registration/Academic screenshots use intercepted synthetic fixtures; their full backend workflows were not rerun for this appearance-only change.
