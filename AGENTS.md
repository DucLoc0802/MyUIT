# MyUIT development instructions

- The owner authorized continuous development through Phases 2–6 on 2026-10-17. Continue independent work without new phase gates; do not invent missing official UIT inputs.
- Read `docs/IMPLEMENTATION_LOG.md` and relevant source before editing. Preserve existing work.
- Root `README.md` and application text: Vietnamese. All other technical documentation and identifiers: English.
- Update the implementation log after every repository-changing task, including validation results and limitations. Keep feature status and README accurate.
- The owner requested root `frontend/` and `backend/` directories and npm commands. Use npm workspaces and `package-lock.json`; do not require a global pnpm installation.
- npm may hoist dependencies to root `node_modules`; resolve installed Next.js guides from `node_modules/next/dist/docs` when they are not present directly under `frontend/node_modules`.
- Next.js App Router, strict TypeScript and Tailwind are required. Keep demo data under `frontend/src/demo/`; it is never a production persistence layer.
- Do not implement Java/Spring Boot. NestJS/PostgreSQL/Prisma are authorized in the current continuous Phase 2–6 scope.
- Learning goals never appear automatically in the general calendar. Never add percentage-based learning progress.
- Check-in and journal are independent. Keep notes when removing check-ins. Use local calendar dates with the configured timezone.
- Do not invent UIT timetables, curricula, GPA policies, grades, or enrollment compatibility.
- Do not commit, push, publish, deploy, or modify external infrastructure without explicit authorization.
- Run applicable lint, type checking, tests and build. Report actual outcomes; distinguish UI simulations from implemented APIs.
