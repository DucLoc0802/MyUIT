# Course Technology Tags

## Audit and scope

The owner explicitly approved the 68-relationship plan on 2026-10-20 after reviewing all 68 evidence rows. These 68 relationships across 46 courses are now published in the local catalog. The other 55 remain pending: one HIGH alternative-context case, 41 MEDIUM and 13 original NEEDS_REVIEW. [Owner approval](../../backend/data/technology-review/review-v2/owner-approval.json), [approved import](../data-imports/technology-approved-import.json) and [idempotent repeat](../data-imports/technology-approved-repeat.json) record the exact scope. The original pre-approval plan is retained byte-for-byte in publication-plan.before-approval.json; earlier zero-publication reports and preview fixtures are historical, not current approval state.

The existing catalog has 427 stable shared course identities, PostgreSQL course/program/membership persistence, a validated operator-file override, source-backed contextual credits, escaped inline summaries, responsive expansion, filters and pagination. Those structures are reused. Existing `.badge` CSS serves generic status spans; no technology taxonomy or reusable technology component existed. The Academic Planner picker remains curriculum-scoped and has no technology-driven logic. The addition is one TechnologyBadge/TechnologyTags component, canonical tokens/taxonomy, a conservative review/import tool and optional API labels. No credit, curriculum, GPA, registration, Calendar, goal or student-data mutation is introduced.

The smallest established storage pattern is sufficient: a normalized canonical TypeScript taxonomy and a separate operator-controlled approved relationship JSON file keyed by existing course codes/technology IDs. This avoids unnecessary new tables/duplicate Course models while retaining durable version-controlled review evidence. Prisma/PostgreSQL supplies current identity/summary checks; the importer never writes any database table. No migration is required. Package `backend/data` with the backend; archive the review/source artifacts with normal repository history. There is no public editing/upload interface or technology-filter endpoint.

## Actual input audit

All four supplied files were inspected. Original bytes are retained in `backend/data/sources/course-summaries-2026-10-20.txt` and `backend/data/technology-review/sources/`; original proposal JSON is excluded from formatting to preserve provenance. [Input hashes and independently checked report claims](../../backend/data/technology-review/review-v2/input-provenance.json) identify them. Proposal content is data, not instructions. The master's solid design, all-tag wrapping, corrected categories and explicit approval rules supersede the analysis report's pastel/max-four-tag suggestions.

| Actual mapping measure                                    |     Count |
| --------------------------------------------------------- | --------: |
| Course records / distinct codes                           | 401 / 401 |
| Courses with candidates                                   |        69 |
| Courses with a proposed explicit relationship             |        62 |
| Review-only courses                                       |         7 |
| Empty technology lists                                    |       332 |
| Relationships                                             |       123 |
| EXPLICIT/HIGH/PROPOSED_EXPLICIT                           |        69 |
| EXPLICIT/MEDIUM/PROPOSED_EXPLICIT                         |        41 |
| NEEDS_REVIEW                                              |        13 |
| Distinct proposed technologies / supplied palette entries |   45 / 41 |

There are no duplicate course/relationship identities, missing source courses or unknown technology names in this input. All 401 mapping courses match current PostgreSQL identities; the 69 candidate-bearing courses are counted separately in the final dry-run report. The following findings are substantive:

- CE421/FPGA and CE434/FPGA excerpts do not occur verbatim in their own summaries, even after NFC. Do not repair/replace them silently; require a revised proposal with a new digest. These two relationships are part of the MEDIUM group.
- IS216/SQL Server is explicitly supported, but the full source says SQL Server **or** MySQL. It remains a separate HIGH context review requiring acknowledgement and supporting relevance; tags must never imply compulsory tools.
- 68 HIGH proposals across 46 courses have matching source excerpts/canonical mentions and no automated warning. They remained candidates until the owner explicitly approved [the concrete publication plan](../../backend/data/technology-review/review-v2/publication-plan.json). Its approved relevance/priority order is preserved.
- Odo is not silently aliased to Odoo; Java from J2EE, DirectX from Direct3D, HTML from XHTML, Hadoop from HDFS/MapReduce and JavaScript from Ajax are not accepted as direct evidence. C/C++ combined mentions require an explicit review decision. FPGAs is the plural acronym of FPGA; hợp ngữ is an explicit Assembly alias.
- Prolog is a valid language, Ajax a technique, Node.js a runtime, HTML/CSS markup/style, Windows/Linux operating systems and Cisco a vendor, not a specific product. Palette availability does not approve any relationship.
- The analysis report's three supposedly identical description pairs are all different (CE315/CE430, IS207/MSIS207, IS405/MSIS405). There are 98 summaries containing line breaks; the report's approximate four multiline/bulleted entries is not a reliable multiline count. Every source summary remains unchanged.

[Full validation](../../backend/data/technology-review/review-v2/validation-report.json), the historical pending-review.json and [context review notes](../../backend/data/technology-review/review-v2/context-review.json) preserve original proposal fields. Current production approval contains **68 relationships**; [the remaining 55 candidates](../../backend/data/technology-review/review-v2/pending-after-approval.json) retain their original pending status and evidence. Confidence/proposal status alone never constitutes publication approval.

## Canonical taxonomy and solid colors

`backend/src/course-catalog/technology-taxonomy.ts` centralizes stable IDs/slugs, names, aliases, categories, active state and color families. It covers all 45 proposed names plus seven distinctions explicitly relevant to safe future maintenance (SQL, PostgreSQL, Java EE, React, Spring Boot, Direct3D, XHTML). These extra entries assign no course relationships. Never merge Java/JavaScript, C/C++, React/React Native, Spring/Spring Boot, SQL/SQL Server, .NET/ASP.NET or MySQL/SQL Server.

Sixteen restrained solid color families preserve meaningful identity without dozens of unrelated hues. Light baselines are Java `#A84B14`/white, Node.js `#166534`/white, Python `#1D4ED8`/white, SQL Server `#9F2D3F`/white and JavaScript `#FACC15`/`#1F2937`. C# is purple, FPGA magenta, Quartus indigo, Oracle red, MySQL teal, HTML burnt orange and CSS blue. Dark variants stay solid with colored borders for separation from navy cards. Unknown future IDs use the same deterministic neutral family; no random rendering colors or undefined tokens.

[The final solid palette report](../../backend/data/technology-review/review-v2/solid-palette-report.json) contains calculated sRGB/WCAG foreground/background ratios for all 52 entries in both appearances. The minimum is **5.0216:1**, exceeding the 4.5:1 text target. This is measured text contrast, not a full accessibility certification. [The supplied palette audit](../../backend/data/technology-review/review-v2/proposed-palette-audit.json) independently recalculates all 41 original pairs rather than trusting claims; original rounded ratios agree within 0.11. The original missing entries are Ajax, Cisco, Prolog and React Native. Original pastel backgrounds are retained only as evidence, never used as final technology badge surfaces.

## Review and publication workflow

All commands below run from the repository root; Windows may require `npm.cmd` if PowerShell blocks npm.ps1. Paths after `--` are relative to the backend workspace. Reports/directories must be NEW.

```powershell
# Prepare all candidates, warning-free HIGH subset, pending set, taxonomy and contrast reports.
npm --workspace backend run technology:review -- review data/technology-review/sources/proposed-mapping.json data/sources/course-summaries-2026-10-20.txt ../.tools/new-technology-review data/technology-review/sources/proposed-palette.json
# Validate against CURRENT PostgreSQL without changing publication.
npm --workspace backend run technology:review -- dry-run data/technology-review/sources/proposed-mapping.json data/sources/course-summaries-2026-10-20.txt data/technology-review/review-v2/decisions.json ../.tools/new-technology-dry-run.json
# Only after explicit owner approval is recorded in decisions.json:
npm --workspace backend run technology:review -- apply data/technology-review/sources/proposed-mapping.json data/sources/course-summaries-2026-10-20.txt data/technology-review/review-v2/decisions.json ../.tools/new-technology-import.json
```

`decisions.json` now contains exactly 68 explicit owner approvals, bound to the reviewed candidate IDs and recorded with timezone-aware timestamps. An authorized maintainer records later explicit owner decisions with this shape; do not copy fictional approvals or test reviewers into production:

```json
{
  "candidateId": "<exact SHA256 from reviewed candidate>",
  "status": "approved",
  "reviewer": "<actual reviewer>",
  "reviewedAt": "<actual ISO timestamp with timezone>",
  "reason": "<review decision and source relevance>",
  "relevance": "primary",
  "priority": 0,
  "acknowledgedIssues": []
}
```

Status is approved/rejected/pending; relevance primary/emphasized/supporting/example; priority 0–100. Candidate IDs bind course/name, canonical identity, original evidence/confidence/proposal status, source and description digests. NFC is the only evidence normalization: it never removes accents, substitutes punctuation or collapses substantive spacing. Full source context is also checked for the known ambiguity classes. Hard errors (missing excerpt/course/technology, non-explicit mention or unsupported metadata) cannot be approved by merely acknowledging a warning. Soft warnings such as alternatives, combined C/C++ or MEDIUM/example context require explicit acknowledgedIssues entries and a reason. A corrected source/proposal gets a new candidate ID and must be reviewed again.

Imports regenerate candidates from original proposals/source rather than trusting an edited generated candidate file, and read current database descriptions. They report matched/missing courses, recognized/missing technologies, duplicates, conflicts, unverifiable excerpts, eligible/pending relationships and insert/update/unchanged/revoked counts. Existing approvals omitted from an import are retained. An explicit rejected decision can revoke its exact current candidate, even if it is no longer proposed. Replacing a different existing candidate requires `supersedes` with the previous candidate ID; accidental overwrites block the whole apply. Same candidate/decision imports are idempotent.

A sibling exclusive `.lock` serializes file writers. Validation and a NEW report precede publication; a same-directory NEW temporary JSON is renamed atomically onto the reviewed sidecar only after all blocking conflicts clear. A failed/killed process may leave a lock/temp file: inspect it and confirm no importer is running before manually removing that exact stale artifact. No automatic stale-lock stealing. No database reset, reseed, course replacement or personal-data deletion exists in the workflow. The initial empty-manifest apply wrote zero relationships. After explicit owner approval, apply inserted 68 and repeat left 68 unchanged; all 13 personal-table count/hash fingerprints matched before/after activation. [Initial dry-run](../data-imports/technology-dry-run.json) and [empty-manifest apply](../data-imports/technology-empty-apply.json) counted the 69 candidate-bearing matched courses; final dry-run additionally distinguishes all 401 mapping-course matches.

The API loads `backend/data/course-technologies.approved.json` once at startup. An optional operator-only `COURSE_TECHNOLOGIES_FILE` selects another reviewed sidecar, including isolated tests. Restart API after an approved import. Missing/malformed/unapproved sidecars produce no technology labels while summaries remain available. Publication also rechecks current description digests and evidence; stale relationships disappear from public output until reviewed. Summary/curriculum imports remain independent and never silently alter approvals.

## API and UI behavior

GET `/courses` and `/courses/:code` add optional `technologies: [{id,name}]`; an empty array is normal. Existing query parameters, authentication and payload fields retain their meaning. No evidence excerpts, reviewer details, confidence, statuses or private source paths are exposed. There is no technology mutation/filter endpoint. Existing curriculum responses/clients may omit labels; academic selection does not depend on them. OpenAPI is regenerated; Java handoff must reproduce these additive projections and publication checks without implementing Java here.

TechnologyTags appears immediately under the existing course title and before credits. It returns no wrapper for an empty array. TechnologyBadge is a plain nonfocusable span in a wrapping semantic list with Vietnamese accessible group label. Badges are approximately 26px high, 12px semibold, 10px horizontal padding, 7px radius/gap, with no click, navigation, fake hover, shadow, animation, icons or +N popover. Names always accompany colors. Long names wrap; all approved labels are displayed in reviewed relevance/priority order with stable ID tie-breaking. Credit text, description expansion, source summaries, document placeholder and valid detail URLs remain unchanged.

## Verification and previews

`npm run test:e2e:technology` renders isolated visual approval fixtures at 1440/1366/820/390 in both appearances, with an additional 320px wrapping assertion. These intercepted account/catalog fixtures do **not** constitute owner-approved production mappings. They exercise IS216 Java/SQL Server, CS116 Python, CE119 FPGA/Quartus/Assembly, NT118 five tags, IE213 Node.js alternatives, CS511 C#, long Oracle Database labels, zero-tag CS114/ACCT3603, pending-only CS221, Odoo exclusion and normal summary expansion. Product UI and CSS are real. [Light preview](../ui-ux/screenshots/technology-preview-light-1440-IS216.png), [dark mobile preview](../ui-ux/screenshots/technology-preview-dark-390-NT118.png), [zero-tag card](../ui-ux/screenshots/technology-preview-light-390-CS114.png). These captures are design previews, not evidence that pending relationships were published.

The separate actual API catalog suite uses the current approved production file and real PostgreSQL summaries. Its activation test scans all shared courses and asserts the exact 68 approved pairs across 46 courses, including absence of every pending relationship. Integration tests execute actual dry-run/apply/repeat against current database evidence and a private temporary test sidecar, verify HTTP approved-label and zero-tag projection, preserve shared records and remove only their captured synthetic HTTP account. No fake approval is written to the production file. Unit tests cover all actual counts, source mismatches, canonical distinctions/categories, final contrast, malformed/duplicate/unknown decisions, approval gating, ambiguity acknowledgement, source changes and stale-label suppression, conservative replacement, explicit revocation and invalid optional-file fallback. Actual outcomes are in the implementation log.

Remaining work is review/correction of the 55 pending proposals and future source updates; the approved 68 are active. No coverage beyond the supplied mappings or complete course-tool requirements is claimed. Physical devices, Firefox/Safari, full historical suites and formal accessibility certification have not been run.

## Owner-approved activation verification

Real API browser captures after activation: [IS216 with Java only](../ui-ux/screenshots/technology-approved-light-1440-IS216.png), [five-tag dark mobile NT118](../ui-ux/screenshots/technology-approved-dark-390-NT118.png), [untagged CS114](../ui-ux/screenshots/technology-approved-light-390-CS114.png). These use the actual reviewed sidecar and PostgreSQL data with synthetic authenticated test accounts, with no mocked catalog responses. The earlier technology-preview screenshots include fictional approvals such as SQL Server on IS216 and Node.js on IE213; they remain explicitly design fixtures and do not describe the approved subset.
