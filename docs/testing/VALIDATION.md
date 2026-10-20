# Validation and reproducible demo

## Toolchain

Node >=22.13, npm (validated with 11.19.0). The reference backend intentionally pins the compatible NestJS 11 / Prisma 6 line; major upgrades require their own compatibility review. Use the workspace lockfile. Prisma migrations target PostgreSQL only. No SQLite substitute or in-memory repository is used to claim database integration.

## Local commands

`npm run setup:local` creates ignored environment files with a random database password only if neither exists. `docker compose -p myuit up -d postgres` starts a localhost-only database. Run `npm run db:generate`, `npm run db:migrate`, `npm run build`, then `npm run api:start` and `npm run dev` in separate terminals. Default web mode uses the real API; `NEXT_PUBLIC_DATA_MODE=demo` explicitly chooses isolated fixtures. Swagger UI is `/api/docs` on the API server; generated contract is `contracts/openapi.json`.

The repository now uses npm workspaces at root `frontend/` and `backend/`. Development commands are `npm run dev` inside frontend and `npm start dev` inside backend. The latter compiles first, restarts on successful source changes and retains the previous running process while a new compilation has errors. Use `npm ci` at the repository root to install both workspaces from the npm lockfile.

## Checks

`npm run lint`, `npm run typecheck`, `npm run test`, `npm run test:integration`, `npm run build`, `npm run format:check`. Integration tests create unique users and delete only their own fixture users afterward. Never point tests at a production database. `npm run test:e2e` checks the explicit demo UI on desktop/mobile Chromium. `npm run test:e2e:api` checks real-account browser scenarios on port 3200 with live PostgreSQL; set the running API's WEB_ORIGIN to `http://127.0.0.1:3200`. Run the two Next dev configurations sequentially in this checkout. Browser fixture accounts remain in the disposable local database. Actual pass/failure counts are recorded in the implementation log, not assumed here.

## Shared contract scenarios

Start either backend and run `API_BASE_URL=<base>/api/v1 node scripts/contract-smoke.mjs` (PowerShell: set `$env:API_BASE_URL` first). This standalone HTTP runner checks authentication/cookie/CSRF, goal creation, duplicate check-in, journal preservation, invalid date rejection and session revocation without reading NestJS internals. It creates a disposable fixture account and deletes its goal; remove that account separately in a disposable database. Backend-specific integration tests add ownership, constraints and module coverage.

## Honest portfolio demonstration

Register a new user, create a goal, save a note and rating, check in, remove check-in and show the preserved note; reload to prove persistence. Open a past date in the goal calendar, read its journal and inspect server streak statistics. Try the same resource with another account to demonstrate 404 ownership protection. Create weekly manual class events, cancel one date, restore it through the event details' adjusted/canceled occurrences action, and show time-positioned overlap lanes. Save a conflicting registration plan and show confirmation refusal. Enter raw academic records and show the explicit missing-source analysis instead of a fabricated GPA. Run the commands above and show their actual results.

## Frontend audit coverage

The API browser configuration includes desktop (1280×720), tablet (820×1180) and mobile (390×664 CSS pixels, emulated iPhone 13) Chromium projects. Nine scenarios per viewport cover real register/login/logout, persisted independent check-in/note/rating, past journal selection, archive/read-only behavior, keyboard drawer/dialog focus, event CRUD, proportional overlap blocks, occurrence overrides/restoration/cancellation/series deletion, manual plan preview/save/attestation, raw academic record reload, settings, Vietnamese validation, private-session expiry handling, synthetic UIT workbook import/HT2/idempotence and full-semester period patterns/exceptions.

Manual goal completion coverage includes cancel without mutation, accessible confirmation/focus return, early/late completion, retained planned dates and journal/rating/check-in history, a real completion date instead of remaining days, read-only completed history/calendar, reminder suppression and explicit reopening. Real PostgreSQL acceptance additionally covers cross-owner/CSRF rejection, concurrent duplicate completion with a stable timestamp, serialization with daily writes, unknown legacy completion dates and completion-time statistics after days have elapsed. Theme screenshots cover authentication, dashboard, goals, Calendar, planner, Academic and Settings. These checks complement inspected centralized tokens, remaining semantic greens and nominal contrast measurements; they are not full visual/accessibility certification.

The refresh-recovery test deliberately returns HTTP 503 for event reads after a real successful POST and verifies exactly one event creation after retry. The session-expiry presentation test deliberately supplies an HTTP 401 for an analysis request; real expiry/security rules remain covered separately by backend integration tests. These intercepted failure cases do not substitute for real persistence scenarios.

The visual audit independently captured all nine routes at 1440×1000, 820×1180 and 390×844 before and after implementation. Local ignored artifacts are `.tools/ui-audit/`; selected sanitized synthetic-account images are under `docs/ui-ux/screenshots/`. Browser screenshots and DOM overflow checks supplement interaction tests; no automated suite alone establishes complete UX or accessibility compliance.

## Limits

Registration lifecycle coverage adds exact-group revoke, reset with preserved drafts, both Calendar choices, protected personal/prospective/shared schedules, deletion of retained plans, explicit reconfirmation without duplicate/overwritten events, cancel/restore without revoking confirmation, stale decisions, cross-owner/CSRF rejection, repeated/concurrent requests and repeatable legacy backfill with missing meetings left missing. PostgreSQL fault injection creates a fixture-scoped temporary foreign-key guard, forces a linked event deletion to fail after join removal, and verifies complete rollback of flags/joins/events before dropping the guard and retrying. Its expected server-side Prisma error is not a failed test.

The browser lifecycle scenario runs against the real local parser, API and PostgreSQL in desktop/tablet/mobile Chromium. It verifies explicit unselected keep/remove radios, Back without mutation, retained badges, grouped Calendar removal, reset-disabled empty state, preserved drafts, plan deletion and personal-event protection. Account regression deliberately holds a previous session's event request until after logout/login, then returns 401 to ensure it cannot expire the new session; genuine current-session expiry remains separately tested. Executed counts and diagnostic reruns are recorded in the implementation log. Screenshots use synthetic data.

The GitHub Actions workflow is supplied but has not run remotely without a push. Physical-device, Safari/Firefox, penetration, load and full accessibility audits remain separate work. No recovery email, browser push, official enrollment verification or official academic engine is claimed. Sample-specific XLSX import now has parser, PostgreSQL integration and desktop/tablet/mobile browser scenarios; `contracts/fixtures/uit-timetable.sample.xlsx` contains synthetic data only. Actual owner-file inspection outcomes and the executed checks are in `../IMPLEMENTATION_LOG.md`. Local Docker volumes persist until explicitly removed; routine shutdown must not use `down -v`.

## 2026-10-19 — Simplified Course Catalog v1.0

Executed final results: backend unit 30/30 and frontend unit 40/40; PostgreSQL HTTP integration 16/16; synthetic-catalog Chromium acceptance 3/3 and empty-catalog/auth/confirmation/sidebar regression 9/9 across desktop/tablet/mobile, retries disabled. Root lint/typecheck/backend+frontend production build passed. The catalog fixture is synthetic non-UIT data in backend/test/catalog.fixture.ts, activated only by an isolated COURSE_CATALOG_FILE; the checked-in production catalog is empty. Current data rules and screenshot links are in ../business-rules/COURSE_CATALOG.md. The implementation log records initial failures, actual filter-race correction, final capture checks and remaining browser/device limits.

## 2026-10-19 — Academic selectors and curriculum reference

Backend unit 36/36, frontend unit 40/40; full PostgreSQL HTTP integration 19/19 after recovering the unavailable local database; new academic browser acceptance 3/3 plus final mobile presentation 1/1, and relevant auth/branding/confirmation/sidebar regression 9/9. All browser runs use real APIs at desktop/tablet/mobile Chromium with retries disabled. Root lint/typecheck and backend/frontend production build passed. Source facts are reviewed IS-2024 curriculum data; user records are synthetic acceptance data. Timeline is disclosed as estimated and no GPA/academic-semester planner is claimed. See the implementation log and ../business-rules/ACADEMIC_PROFILE_AND_CURRICULUM.md.
