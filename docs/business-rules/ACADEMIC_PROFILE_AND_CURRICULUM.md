# Structured academic profiles and curriculum reference loading

## Scope and sources

This 2026-10-19 update implements dependent profile selectors and a read-only curriculum reference view. Actual student attempts remain in StudentCourseRecord. There is no new semester-planning/GPA subsystem, grade inference, automatic enrollment, calendar insertion, earned-credit count or completion status.

Reviewed primary sources:

- [UIT program directory](https://portal.uit.edu.vn/chuong-trinh-dao-tao): its public page embeds program listings with intake_years, major, he_code and tot_code. Only reviewed CQ/CQUI listings establish the twelve canonical major names and positive cohort coverage; IoT, Japanese-oriented, international, honors and other tracks are not introduced as independent majors. A missing listing is not evidence that enrollment is impossible. The profile is self-reported; an unreviewed cohort displays an explicit note and never resolves a different cohort's curriculum.
- [UIT admissions major directory](https://tuyensinh.uit.edu.vn/nganh-dao-tao): cross-checked major names, excluding separately marketed international tracks as new majors.
- [Information Systems, intake 2024](https://student.uit.edu.vn/content/cu-nhan-nganh-he-thong-thong-tin-ap-dung-tu-khoa-19-2024): reviewed course tables in sections 3.3–3.5 and sample teaching plan 4.3. Confirms Management and Healthcare branches and regular training. This release supports **exactly the reviewed 2024 cohort**; it does not extrapolate the page's title to later admissions without reviewing their applicable version.
- [UIT public notices](https://www.uit.edu.vn/thong-tin-thong-bao): the 2026–2027 HK1 registration notice states 2026-09-07 as the teaching start. The linked DAA endpoint returned HTTP 403 during local inspection; a complete official semester calendar was not obtained.

The one reviewed curriculum HTML snapshot has SHA-256 7f765c70aa7eca8d2585f30b069a08e5408d8a4c64a753d8b828181485d10e37. Original inspection copies and one-time curation scripts remain under ignored .tools; the application never scrapes university sites at runtime. Reviewed table indexes 2–8 contain respectively 18, 7, 12, 14, 19, 3 and 2 course rows; sample-semester rows are in tables 9–11. Four explicit internship/graduation alternatives were transcribed from the adjacent reviewed prose. The merged catalog has 74 unique course identities.

Descriptions remain null and requirements remain unverified: no AI summary, prerequisite inference from images or missing-record-as-none assumption. Credits marked separately in the source remain null. These reference facts do not certify GPA rules or graduation eligibility.

## Reference data and identities

backend/data/academic-registry.json defines UIT (id uit), regular training (id regular), twelve stable major IDs, verified positive cohort listings, two 2024 IS specialization IDs and three viewing contexts. They are views of one reviewed curriculum, not three invented degree programs:

- uit-is-2024-common: shared courses and shared choices before choosing a specialization.
- uit-is-2024-management: common + Management compulsory subjects and relevant graduation topics.
- uit-is-2024-healthcare: common + Healthcare compulsory subjects and relevant graduation topics.

Each context links by the same ID to existing Course Catalog programs. Course definitions are stored once in backend/data/course-catalog.json. Program classifications additionally support nullable contextual credits, specializationId, recommendedSemester and electiveGroup. These optional fields preserve compatibility with existing catalog JSON fixtures. Public projection still excludes sourceReference and creditsSource.

Requirement types are required, elective, optional or unknown. The nineteen free-elective suggestions are shared by both branches according to the source, including some healthcare subjects; that is distinct from incorrectly loading the other branch's compulsory subjects. The source's free-elective minimum is a group requirement, not an instruction to complete every suggestion. Thesis, capstone and enterprise-capstone alternatives are optional graduation routes; no route is auto-selected. Recommended semesters come only from identified sample-plan rows. No total curriculum-list sum is treated as earned credits.

New major/cohort data must be manually reviewed. Keep stable IDs, source references and exact membership; validate the catalog with npm --workspace backend run catalog:validate and run academic rule tests before restarting the backend. Changing these files does not rewrite profiles or student attempts. Program resolution considers university, major, exact admission year, training mode and specialization. One matching version resolves automatically, multiple versions require a choice, zero versions returns the honest unavailable state. Unsupported selections never fall back to 2024.

## Timeline policy

The server's today is derived in Asia/Ho_Chi_Minh. New admission-year choices run from 2021 to that calendar year inclusive; future years are rejected server-side. An older year may be retained only when it already belongs to the same user's saved profile. It is added as a clearly labeled retained option, never silently clamped to 2021.

The pure semesterOptions function is shared by backend validation and frontend options. Until a complete official calendar is reviewed, use an **estimated** September 1 academic-year start and February 1 second-term boundary. The known 2026 start overrides that year's September boundary with September 7. Even that year has estimated term status because a verified complete interval/end date was not available. Do not label this fallback official.

Generate two terms for each chronological academic year through the current academic year; there is no fixed four-year duration cap. In October 2026, a 2025 entrant can choose prior Year 1 terms or estimated current Year 2 term 1. Year 2 term 2 is visible as upcoming and disabled in the current-semester selector. No Year 3 option appears. Before the admission year's academic start, no current-semester option is fabricated. Upcoming terms cannot be saved as current; future academic planning remains a separate future workflow. Changing the admission year recalculates eligibility and clears an incompatible draft semester.

## Persistence, reconciliation and concurrency

No Prisma model, migration or column change is required. User.academicProfile remains JSON, now written as version 2 with universityId, majorId, admissionYear, trainingModeId, specializationId, programId and currentSemesterId. Training mode is never stored as curriculumVersion. Empty specialization/program/semester states use empty strings in requests, not null. Existing human-readable university/major and a resolved curriculumVersion remain available for compatibility.

GET preserves the raw stored profile and returns a separately mapped selection, needsReconciliation and revision. Known legacy UIT/name aliases can map to IDs for editing; unknown values remain visible for reconciliation. Raw old curriculum-version/semester strings are not interpreted as valid current selections. Reading does not migrate anything. On deliberate save, the first original legacy profile is retained under legacyProfile. Older admission years and all existing grades/course identities survive reconciliation. Deleting the profile still leaves attempts intact.

Every PUT requires the latest revision from GET. It is SHA-256 of recursively key-sorted JSON, so PostgreSQL JSONB ordering cannot create false conflicts. The server checks it in a serializable transaction; stale/racing writes return 409. With existing course attempts, changing the curriculum identity requires confirmCurriculumChange=true. The UI first presents explicit confirmation and never silently moves, replaces or deletes attempts. No new attempt status is introduced. A matching personal course code is labeled only as an existing self-entered record, not passed/earned/officially compatible.

## API contract and UI

All endpoints reuse session ownership/CSRF conventions and existing error envelopes:

| Endpoint under /api/v1     | Contract                                                                                                                                                                                                                             |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| GET /academic/options      | UIT, regular mode, curated majors, applicable specialization definitions, available program contexts, current local date/timezone and admission years. Internal source references are omitted.                                       |
| GET /academic/profile      | Raw profile, normalized edit selection, revision, needsReconciliation and verified=false. No write/migration.                                                                                                                        |
| PUT /academic/profile      | ID-based selectors, revision and optional confirmation. Validates dependencies, chronology, legacy-year retention and exact program resolution. Old arbitrary-name PUT bodies are now rejected; GET preserves their historical data. |
| GET /academic/curriculum   | Courses for the saved structured profile, resolved program and missing-profile/legacy-profile/unavailable/common-only/available state. Read-only; reuses catalog course identities.                                                  |
| Existing records endpoints | Unchanged actual raw-grade attempt CRUD and ownership.                                                                                                                                                                               |

The optional profile form is compact after saving, with Chỉnh sửa hồ sơ to expand it. Ngành học is a searchable, keyboard-operable combobox storing only registry IDs. Specialization appears only for reviewed major/cohort branches; changing dependencies clears incompatible draft values. Course reference and entered results have separate Vietnamese headings. The reference list has code/name search and requirement/group filters, source-backed credits/recommended semesters, catalog detail links, explicit missing states and a bounded keyboard-focusable table region. It has no syllabus UI.

The pre-existing academic-record dialog remains the deliberate actual-result workflow. Add-to-planned-semester and expected-grade actions are not shown because this repository has no academic semester plan model yet. The existing class RegistrationPlan is not repurposed as an academic plan. Semester/GPA work remains separate and unimplemented rather than being simulated or duplicated here.

OpenAPI includes request DTOs and explicit response schemas. The future owner-built Java backend should preserve these stable IDs, revision/confirmation semantics, raw-profile reconciliation, timeline policy disclosure and read-only curriculum/actual-record boundary. No Java source is changed.

## Browser evidence

Actual local captures: profile selectors on [desktop](../ui-ux/screenshots/profile-selectors-desktop.png) and [mobile](../ui-ux/screenshots/profile-selectors-mobile.png), saved Healthcare curriculum on [desktop](../ui-ux/screenshots/curriculum-healthcare-desktop.png) and [mobile](../ui-ux/screenshots/curriculum-healthcare-mobile.png), 2025-cohort semester configuration on [desktop](../ui-ux/screenshots/profile-2025-semesters-desktop.png) and [mobile](../ui-ux/screenshots/profile-2025-semesters-mobile.png). Reference course facts are from the reviewed source; user accounts, self-entered credits and grades are synthetic acceptance data. Captures hide toast/skip-navigation overlays only through Playwright screenshot styling; production behavior is preserved.

## 2026-10-20 — Shared summaries added independently

The owner supplied 401 course summaries, now merged into a 427-identity PostgreSQL shared catalog. This does not extend the reviewed academic registry or establish additional curriculum memberships, credits, requirements, LT/TH breakdown or policies. All original 74 reviewed course identities and the three IS-2024 viewing contexts remain intact; 26 of those identities are absent from the summary source and retain unknown descriptions. Five existing names differ from the source and are retained with conflicts reported. General catalog browsing no longer auto-filters by profile, while the Academic Planner picker continues using its exact verified program. See COURSE_CATALOG.md for current persistence, source evidence, controlled imports and UI behavior; earlier file-only/no-description statements describe the previous dataset.
