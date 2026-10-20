# Local operations and security boundaries

Run Node and PostgreSQL locally. `scripts/setup-local.mjs` creates random ignored development credentials without printing them; preserve existing environment files. The supplied examples contain placeholders only. Never copy local `.env` files into version control or screenshots.

The root npm workspace contains `frontend/` (Next.js) and `backend/` (NestJS). Install from the root with `npm ci`; `package-lock.json` is authoritative. Run `npm run dev` inside `frontend` and `npm start dev` inside `backend`. The backend's start dispatcher also accepts `npm run start:dev` or `npm run dev`; all use the same TypeScript watcher. It starts/restarts the API only after a successful compilation and stops its owned compiler/API child processes on Ctrl+C. `npm start` without `dev` runs the compiled API and requires `npm run build` first.

Root shortcuts are `npm run dev` for frontend, `npm start dev`/`npm run api:dev` for backend development, and `npm run web:start` for the built frontend. All npm workspace commands set the package working directory, so backend environment loading stays under `backend/.env`. No global pnpm installation is required.

Docker Compose provisions only PostgreSQL 17 on `127.0.0.1:5432` with a named volume and readiness check. NestJS uses database `myuit_nest`. The future Java implementation must use a separate database and its own Flyway history. Do not run competing migration owners against this database.

Apply versioned migrations using `npm run db:migrate`. Do not use schema push as deployment history. Generate Prisma Client after installing dependencies. Prisma 6 is intentionally retained for stable compatibility rather than mixing version-7 config/adapter conventions into the reference.

For routine shutdown, stop application terminals and use `docker compose -p myuit stop`. Do not delete volumes unless the owner explicitly intends to discard local data. Before schema changes on a valued database, take a PostgreSQL backup and verify restore in a separate disposable database; this execution does not claim backup/restore testing or modify external infrastructure.

Production deployment is not authorized or performed. Before a real deployment: provision HTTPS, secure cookies and same-origin routing; supply a protected DATABASE_URL and WEB_ORIGIN; validate backups, resource limits, log retention and recovery; review session expiry and adaptive password KDF cost for the actual host. The reference app binds loopback by default. The process-local limiter is suitable for one process only; a distributed deployment needs a coordinated rate-limit store. No Redis or cloud component is introduced speculatively.

The confirmation lifecycle requires additive migration `20261018090000_registration_confirmation_lifecycle` before starting the updated API. Generate the updated Prisma Client with the backend stopped if Windows holds its engine DLL open. Startup reconciliation runs under a global transaction advisory lock and then owner locks, attaches existing legacy identities/confirmation flags, and never creates missing meetings or reactivates revoked groups. Startup cost depends on historical import volume; do not bypass the migration with schema push or claim bulk-history backfill performance. Runtime metadata reads use explicit indexed bindings.

GitHub Actions uses a disposable isolated PostgreSQL service with local trust authentication solely in its ephemeral CI job; the development Compose service always requires a generated password. CI configuration is not evidence of a remotely passed workflow.
