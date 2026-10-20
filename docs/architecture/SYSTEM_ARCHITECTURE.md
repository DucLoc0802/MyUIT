# System architecture

## Consolidated v1 update — 2026-10-19

The owner consolidated request supersedes historical phase gates and blanket simulation refusal. Personal semester plans, explicit actual/expected final grades, conditional outcomes, owner-rule DTBHK/DTBC/DTBCTL simulations, persisted real in-app switches, portable personal exports and password-confirmed transactional data deletion are implemented. Existing raw records remain untouched and excluded from simulation until deliberately re-entered. Shared catalog/registration/Calendar/goals retain their independent identities. PersonalWorkspace is an additive owned JSON table with revision-checked writes and an empty monotonic tombstone after deletion. No current official UIT policy certification, automatic restore, background notifications or Java implementation is claimed. See [current semester planning and data rules](../business-rules/V1_SEMESTER_PLANNING_AND_DATA.md) for schemas, precise integer arithmetic, limits, privacy, ingestion, deletion and Java reproduction. Actual execution results are in the implementation log.

## Assessment and current scope

The supplied workspace was empty on 2026-10-17. Phase 0–1 established the Next.js UI without replacing existing work. The owner subsequently authorized continuous execution of Phases 2–6. Java remains the owner's independent learning implementation. No commit, push, external deployment or official university compatibility is implied.

## Implemented architecture

```mermaid
flowchart LR
  Browser[Vietnamese React UI] --> Web[Next.js App Router]
  Web -->|same-origin /api/v1 rewrite| API[NestJS modular monolith]
  API --> Auth[Session and ownership guards]
  API --> Goals[Learning Goals]
  API --> Calendar[Calendar and exceptions]
  API --> Records[Academic raw records]
  API --> Plans[Manual registration plans]
  API --> Prisma[Prisma 6 client and migrations]
  Prisma --> PG[(PostgreSQL 17: myuit_nest)]
  Docs[Generated OpenAPI] -.-> API
  Java[Owner's future Java backend] -.-> Docs
  Java --> JavaPG[(Separate database/Flyway history)]
```

`frontend` owns rendering, interaction/forms, responsive behavior and UX validation. `backend` owns authentication, authorization, database writes, validation, date/streak logic, recurrence, conflicts and deterministic missing-input analysis. Frontend never accesses PostgreSQL. Database constraints and atomic operations protect integrity independently of UI validation.

Default frontend mode uses real REST. `NEXT_PUBLIC_DATA_MODE=demo` explicitly enables synthetic fixtures isolated in `src/demo`; they are not fallback production records. `AppProvider` loads the session and owned resources; mutations await a server result, retain failed form state and display errors. A single context is sufficient; no Redux/Redis/microservices are introduced.

The initial date is computed in the dynamic server layout; the client refreshes its local date every minute. A user's IANA timezone determines goal dates, initially Asia/Ho_Chi_Minh. Each calendar series retains its creation timezone; occurrence conflicts compare UTC instants. UI remains Vietnam-focused and does not claim comprehensive DST-ambiguity UX.

## Backend modules

- Prisma global service: lifecycle connection/disconnection and typed client.
- Auth: standard password hashing, revocable opaque sessions, CSRF, public profile.
- Learning Goals: owned CRUD/history, independent check-ins/journals and derived statistics.
- Calendar: raw series CRUD, bounded weekly expansion, cancellation/modification/restore, overlaps.
- Academic: optional user-supplied profile and raw attempts; missing-source analysis only.
- Registration plans: owned manual-class selection, snapshots, preview/conflict validation, user-reported confirmation.
- Common: guards, strict validation, consistent error filter, date conventions.

The owner-supplied prospective XLSX enables sample-specific timetable parsing, isolated workers, owned catalogs, selected-class preview and finite idempotent calendar insertion. No speculative formats, enrollment eligibility, GPA policy or curriculum tables are generated. Verified academic calculations still require curriculum/grading sources. See `../business-rules/TIMETABLE_IMPORT_RULES.md` for source provenance and importer boundaries.

## Contract and persistence boundaries

Generate `contracts/openapi.json` from implemented controllers/DTOs/response schemas. The old draft was removed to prevent competing truth. Reusable HTTP acceptance sequences and English module handoffs support independent Java implementation. Prisma owns Nest's migrations only; never let Flyway modify the same database.

Prisma 6/NestJS 11 are intentionally compatible pinned major lines. PostgreSQL 17 is provisioned locally through Compose with a random ignored password, localhost binding, health check and persistent volume. Schema changes use versioned migrations rather than schema push.

## Conventions and operations

English identifiers/technical documents, Vietnamese UI/root README, strict TypeScript, no broad `any` or diagnostic suppression. Read root/framework `AGENTS.md` and installed `node_modules/next/dist/docs/` guidance before relevant edits. Ignore generated `next-env.d.ts`. Do not run Next type generation/build/dev startup concurrently because they share generated declarations. Unit, PostgreSQL HTTP, shared-contract and browser checks are distinct; report actual execution results.

See `DATABASE_DESIGN.md`, `OPERATIONS.md`, API guidelines and validation documentation for constraints and reproducible commands. Public framework references: [NestJS OpenAPI](https://docs.nestjs.com/openapi/introduction), [Next.js installation](https://nextjs.org/docs/app/getting-started/installation), [Prisma 6 PostgreSQL](https://docs.prisma.io/docs/orm/v6/overview/databases/postgresql).

## Phase A presentation update — 2026-10-19

The academic route is now labeled Academic Planner and `/courses` is a frontend preparation shell. This phase introduces no schema, academic calculation, catalog dataset, API or Java implementation changes. Existing records, profile validation and ownership rules are preserved. See [branding, scope and B/C/D roadmap](../BRANDING.md); the owner requires review before those phases.

## 2026-10-19 — Simplified Course Catalog v1.0

CatalogModule adds authenticated GET-only course directory endpoints. Curated JSON is validated at startup and explicitly projected to public DTOs; invalid data produces catalog-only 503 responses. This operator-curated shared dataset is distinct from demo fixtures, owner section imports and student persistence. No cross-module writes are introduced.

Current specification and ingestion/API rules: [Course Catalog v1.0](../business-rules/COURSE_CATALOG.md).

## 2026-10-19 — Structured academic profile and curriculum loading

Implemented stable university/major/specialization/training-mode/cohort selectors, estimated timeline eligibility and exact curriculum-context resolution. GET remains non-mutating; version-2 profile saves preserve original legacy data, require a current revision and require confirmation when changing curriculum with actual attempts. Shared catalog facts now contain 74 reviewed IS-2024 course identities across common/Management/Healthcare contexts. Other cohorts/programs remain explicitly unavailable; descriptions, prerequisites and full grading policy are not inferred. No schema migration, student-record replacement, academic-semester/GPA engine or Java source change. See [current rules, official sources and API](../business-rules/ACADEMIC_PROFILE_AND_CURRICULUM.md).
