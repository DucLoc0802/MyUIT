# Progressive Course Catalog

This 2026-10-20 specification supersedes the compact-list design and profile-derived default filtering in v1.0. Documents remain outside scope: the new underlined unavailable-document label is plain text, with no action, URL, upload, storage or viewer.

## Shared facts and academic context

The catalog is shared reference data, separate from owned student attempts, personal semester plans and registration sections. Stable uppercase course codes identify shared names and summaries. Credits may be null. Program membership, required/elective status, knowledge group and applicable credit overrides belong to a verified program/version context. Never infer these from a prefix, name or summary. Unknown membership does not prove exclusion from a curriculum.

General browsing includes every shared course regardless of the user's profile or curriculum completeness. A profile recommendation returned by `/courses/options` is informational; neither list nor detail applies it automatically. Users explicitly select a major/program context and can reset to all courses. Required/elective and knowledge-group controls are disabled without a selected program. Direct unsupported classification queries still return `contextRequired: true`. Major filtering restricts verified memberships only.

Search normalizes case, Vietnamese accents and đ/Đ and accepts exact/partial course codes and names, never class-section suffixes. Exact codes rank first, followed by stable code order. Search submits explicitly rather than issuing a request per keystroke. API pagination defaults to 20; UI counts come from the response. No hardcoded 401 count in the interface.

For credits, an explicitly present contextual value takes precedence, including null. Otherwise the shared verified value applies. Null displays “Chưa có thông tin tín chỉ”, never zero or an estimate. Course-level values are retained only where prior reviewed evidence supports them. The existing reviewed IS-2024 data remains unchanged; new summary-only identities receive no classifications or credits.

## Source and actual import

The owner-provided UTF-8 text is retained byte-for-byte in `backend/data/sources/course-summaries-2026-10-20.txt`. SHA256: `5bc1d4ce9d776f44b73270d1e7cde5d93f9f05e6385d6101d6338d6b2421f6d3`. It contains 401 sequential numbered records, 401 distinct codes and no missing names/summaries. Longest summary: 1,507 characters. Summaries retain original Vietnamese/English, spellings, paragraphs, bullets and numbered topics. Normalization changes line endings and trims outer whitespace only. Source content is data, never instructions or executable HTML. This source does not establish official credit values or curriculum coverage.

The initial import merged with 74 existing reviewed identities and three viewing contexts: inserted 353, filled 48 summaries, unchanged 0, duplicates 0, invalid 0. Total shared identities: 427. All 401 source summaries are present. The 26 previously reviewed courses absent from the text remain available with unknown descriptions. Five differing names (EC214, IS335, IT001, SS007, SS008) retain existing values; [the first report](../data-imports/course-summaries-import-first.json) records both versions. No nonempty summary conflicts occurred. [The second actual import](../data-imports/course-summaries-import-repeat.json) inserted 0, updated 0 and left 401 unchanged, reporting the same five name differences. Counts describe the logical merge against the reviewed base; the first database bootstrap also stores those original 74 identities.

Count/hash fingerprints of all 13 pre-existing personal tables were identical before/after the two actual imports. The importer never accesses personal delegates. Browser test accounts created later are synthetic and separate from this preservation check.

## Persistence and controlled maintenance

Additive migration `202610200001_shared_course_catalog` creates:

- `SharedCourse`: code primary key, name, nullable description/DECIMAL credits, internal source references, optional summary provenance and existing validated requirement records.
- `SharedCatalogProgram`: stable ID and validated program evidence/metadata.
- `SharedCourseMembership`: composite course/program identity, restricted foreign keys and validated contextual metadata. Source-backed context credit overrides are independent of shared values.

No existing student table is migrated, rewritten or linked by a deletion cascade. Requirements and context metadata reuse the existing closed validated JSON shape rather than introducing speculative curriculum attributes. Full lecture/practice, admission-cohort registries and elective-rule datasets are not fabricated; only currently supported verified fields are accepted. New formats should extend validation/tests deliberately when real data arrives.

At API startup, `CatalogService` reads and validates a PostgreSQL snapshot once. Restart the API after operator imports to refresh this snapshot. If both shared tables are empty, the shipped `backend/data/course-catalog.json` is the backward-compatible reviewed seed/fallback. If `COURSE_CATALOG_FILE` is explicitly configured, that operator-controlled file overrides database loading (including isolated tests). Invalid data/database reads fail catalog requests with 503 while unrelated modules remain available; there is no silent fallback from a corrupt database to a different dataset.

Run from the repository root using npm (commands below use npm.cmd on Windows if PowerShell blocks npm.ps1):

```powershell
npm run db:generate
npm run db:migrate
npm --workspace backend run catalog:validate
# Inspect a conservative merge without database writes; report paths must be NEW.
npm --workspace backend run catalog:summaries -- data/sources/course-summaries-2026-10-20.txt ../.tools/summary-review.json --prepare
# Apply against the CURRENT database, or bootstrap from the shipped reviewed seed.
npm --workspace backend run catalog:summaries -- data/sources/course-summaries-2026-10-20.txt ../.tools/summary-apply.json --apply
```

`--prepare` uses the shipped snapshot and writes a sibling `.catalog.json` staging file; it is not a preview of separately curated database differences. `--apply` rereads current database facts inside a transaction and reports actual merge results. Both require the exact expected 401 valid records; malformed/missing/duplicate records stop the import with diagnostics, never silent skips. Boundaries require standalone row number plus standalone course code, so numbered topics do not split descriptions. Source row number is diagnostic, never identity. SHA256/source-row evidence is retained internally; API projections omit it.

Summary merging adds new identities with nullable metadata, fills only missing descriptions, preserves every existing nonempty name/description and reports differences. Credits, programs, classifications, requirements and personal references are preserved. Apply commands acquire the same transaction advisory lock `67204100`, validate before writing, and never delete shared records. A failed transaction rolls back shared changes. Reports reserve a new file before database mutation; never reuse an old report path. The apply result is written after commit, so a post-commit filesystem failure requires rerunning safely to produce a fresh report.

Future verified curriculum/metadata enrichment reuses current identities:

```powershell
# Prepare a NEW merged JSON and .report.json; base is untouched.
npm --workspace backend run catalog:ingest -- C:\reviewed\incoming.json C:\reviewed\base.json C:\reviewed\merged.json
# Persist reviewed JSON using a conservative merge with CURRENT database facts.
npm --workspace backend run catalog:store -- C:\reviewed\merged.json C:\reviewed\apply-report.json --apply
```

JSON supports the existing context credit overrides, specialization ID, recommended semester and elective group. CSV accepts the existing exact header:

```text
code,name,description,credits,programId,knowledgeGroup,requirementType,recommendedSemester,electiveGroup,sourceReference
```

CSV's credit field is shared; use reviewed JSON for context-specific credit values. CSV programs must already be defined in the reviewed base. Empty metadata never erases existing values. Matching classifications may fill missing fields; contradictory known values are retained and reported. Existing program definitions must match structurally (JSON key order is irrelevant); conflicting definitions fail for review. Adding a new program can associate existing course codes without duplicating identities. Relationships merge only when absent; conflicting known/none requirements require review. No source overwrite/force flag, student UI, public ingestion endpoint, scraping or administration dashboard is added.

## Closed format and API

Root: exactly `version: 1`, `programs`, `courses`; arrays bounded to 10,000. Course fields: code, name, nullable description (max 2,000), nullable credits (0–100 storage bound, up to two decimals), creditsSource, sourceReference, classifications, requirements, optional descriptionSource. Source strings are internal evidence, not independent certification. Credits require a verification source. Unknown credits use null; explicit sourced zero is not a representation of missing information. Programs require ID, major, curriculumVersion, knowledgeGroups and sourceReference. Classifications require programId, nullable knowledgeGroup/requirementType and sourceReference, with optional credits/specializationId/recommendedSemester/electiveGroup. Requirements retain program/type/status/courseCodes/sourceReference; absent means unverified, explicit `none` means verified absence. Unknown/document fields are rejected.

Session-protected read-only endpoints and response fields remain unchanged:

| GET under `/api/v1` | Behavior                                                                                                                     |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `/courses/options`  | Verified program/group options and informational profile recommendation                                                      |
| `/courses`          | q, major, programId, knowledgeGroup, requirementType, page, pageSize; items/total/catalogCount/page/pageSize/contextRequired |
| `/courses/:code`    | Exact case-insensitive shared course; 404 when absent                                                                        |

Page 1–100,000; page size 1–50 (default 20); requirementType all/required/elective. Invalid/unknown query fields return 422. Missing session 401, unavailable catalog 503. There are no catalog HTTP write routes. Opening catalog/detail never creates attempts, changes grades/GPA, registers classes, alters Calendar/goals or deletes user data. OpenAPI remains in `contracts/openapi.json`.

## Cards, detail URLs and module boundaries

One vertical column of cards shows code, linked name, honest credits and only supported contextual classifications. Summaries are escaped plain text with preserved line breaks/whitespace. ResizeObserver measures actual overflow against six readable lines, so short summaries have no expansion button and longer text expands inline with aria-expanded/aria-controls, keyboard access and visible focus. Description reading requires no detail navigation. Detail URLs and URL-based query/back behavior remain valid and share the same source.

Each card ends with underlined plain text “Tài liệu môn học” and muted “Chưa có tài liệu”. It has no href, role=link, tabindex, download handler, click action or network request. No document system exists. Cards use existing light/dark semantic tokens, visible borders and responsive spacing without heavy shadows or decoration.

The Academic Planner picker still shows only its verified selected curriculum; general summary-only identities do not become required courses. Its existing manual entry workflow accepts personal credit values without changing shared metadata; numeric unknown credits cannot be bulk-added or enter weighted GPA. Existing actual/projected histories and registration logic are unchanged.

## Verification and handoff

Reproducible browser command: `npm run test:e2e:catalog`, against an API-mode frontend at `http://127.0.0.1:3200` (override with CATALOG_BASE_URL) and the real migrated/imported API. The API's WEB_ORIGIN must match that frontend exactly. Tests create synthetic accounts and a verified profile, prove general browsing still ignores the recommendation, inspect light/dark at 1440/1366/820/390, short/long/bulleted/English summaries, keyboard expansion, documents, null/verified credits, accents, partial codes, explicit context, pagination, details and no browsing writes/downloads. API source data is real shared imported metadata; account records are synthetic. The suite has no response mocks. Source/merge and rollback-only PostgreSQL tests cover preservation, duplicate prevention and conflicts.

Screenshots: [light desktop](../ui-ux/screenshots/catalog-cards-light-1440-short.png), [dark desktop expanded](../ui-ux/screenshots/catalog-cards-dark-1440-expanded.png), [light mobile bullets](../ui-ux/screenshots/catalog-cards-light-390-bullets.png), [dark mobile](../ui-ux/screenshots/catalog-cards-dark-390-short.png). Actual pass/fail outcomes and limitations are recorded in the implementation log.

Java handoff must preserve shared code identity, nullable credits, context precedence, conservative transactional imports, source privacy, snapshot reload behavior and read-only/student isolation. No Java implementation is part of this task. Complete curricula for other majors/cohorts, missing credits/prerequisites, documents, physical devices and formal accessibility certification remain outside verified coverage.

## Optional reviewed technology labels — 2026-10-20

Cards now support solid noninteractive technology labels immediately below titles. GET list/detail adds optional technologies:[{id,name}], projected only from explicit source-current approvals. Course descriptions/credits/programs and the closed catalog ingestion format remain unchanged; technology metadata is maintained separately and is not accepted through course JSON/CSV ingestion. The owner-approved 68 relationships across 46 courses are now active; the other 55 candidates remain pending. See COURSE_TECHNOLOGIES.md for the source audit, 68-candidate publication plan, color validation, isolated visual previews and maintenance workflow.
