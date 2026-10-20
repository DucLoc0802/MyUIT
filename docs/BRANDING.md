# UIT branding and Phase A delivery

## Asset provenance and usage

Reviewed on 2026-10-19:

- Original: <https://upload.wikimedia.org/wikipedia/commons/0/00/Logo_UIT_updated.svg>.
- File description and attribution: [Logo UIT updated.svg, Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Logo_UIT_updated.svg), attributed to **HannaUIT**, dated 2021-05-12; current file revision uploaded by ABAL1412 on 2023-03-14.
- Listed source: <https://haitrieu.com/blogs/vector-logo-truong-dai-hoc-cong-nghe-thong-tin-dhqg-tp-hcm-uit/>.
- License: [Creative Commons Attribution-ShareAlike 4.0 International](https://creativecommons.org/licenses/by-sa/4.0/). Retain attribution, source and license when distributing the asset; identify adaptations and license adapted artwork under the same or a compatible license. This asset license does not relicense the application source.
- [UIT identity guidance](https://vi.uit.edu.vn/vi/page/huong-dan-su-dung-logo-truong-dai-hoc-cong-nghe-thong-tin) requires the supplied university version and integrity of colors and dimensions. The page links the university's downloadable logo collection.

`frontend/public/branding/uit-logo.svg` is the unmodified 7,588-byte original (viewBox `0 0 868.82666 702.06665`, approximately 1.238:1). Its SHA-1, `32cf494a93d49bbc8c425b74f6cc35417c81b424`, matches the file checksum published by Commons. It contains vector paths and no scripts or external image references. The supplied PNG/JPG serve as visual references; the explicitly requested SVG is the runtime source. Its original colors are retained without matching raster compression or color differences in the references.

`frontend/src/app/icon.svg` embeds those same vector elements, scaled proportionally inside a transparent square with padding. Only the square viewport and placement were added; the emblem geometry and colors were not altered. This adaptation is distributed under CC BY-SA 4.0. Next.js generates icon metadata through its file convention. No previous favicon, apple icon, manifest or competing icon metadata existed in the inspected application.

The shared `UitLogo` component uses a fixed 35px box with `object-fit: contain`; the source ratio is preserved in expanded/collapsed navigation and authentication pages. All runtime branding requests use local application URLs. Root metadata uses `MyUIT` and `%s | MyUIT`; server page metadata supplies Vietnamese route titles.

MyUIT is an independent personal project. Authentication and application pages explicitly disclaim official university ownership, and the existing DuckLock attribution is preserved. Attribution and an open-content license must not be treated as university endorsement or blanket trademark authorization. Before public distribution, the owner must review the actual university-supplied version and applicable permission/trademark requirements; no approval or public deployment is claimed here.

## Delivery boundaries and roadmap

The owner's attached request explicitly limits the initial execution to **Phase A**, then requires review before B/C/D. This newer task-specific boundary takes precedence over the earlier general continuous-development scope.

- **A, implemented:** local UIT branding, favicon, route metadata, seven navigation entries in the requested order, renamed registration/academic headings and links, and a navigable `/courses` preparation page. Existing `/registration-plans` and `/academic` URLs are retained. No redirect or migration is necessary. Existing academic forms and records remain the main `/academic` content for this phase.
- **B, revised by the subsequent v1.0 request:** course-level search, contextual filters, details and JSON ingestion are implemented; reviewed IS-2024 course facts were subsequently added by the academic-profile task; broader data remains unavailable. Document functionality is canceled. See the current [catalog specification](business-rules/COURSE_CATALOG.md). The timetable-import catalog remains separate. Phase A itself did not implement these APIs.
- **C, pending review:** extend existing student records safely, semesters and distinct actual/projected grades, authoritative deterministic GPA and target calculations, inline tables and catalog selection. Existing `StudentCourseRecord` has owner, code/name, decimal credits, optional raw grade and a semester string. Academic profile is user JSON. No official scale, GPA/repeat policy or verified curriculum can be inferred from these records.
- **D, pending review:** cross-module catalog links, responsive polish and regression validation after B/C.

## Architecture, database, API and handoff

Phase A changes frontend presentation only. NestJS academic services, ownership checks, authentication, Prisma schema/migrations, PostgreSQL records and OpenAPI contracts are unchanged. There are no new shared write permissions, catalog endpoints or Java files.

The forthcoming Java implementation should preserve current REST contracts and ownership checks. New catalog/planner contracts must be designed in their authorized future phases and documented before implementation. This document supplements existing architecture, database, academic-rule, API and Java handoff documents without claiming planned models already exist.

## Browser evidence

Actual local synthetic-account captures: [desktop catalog shell](ui-ux/screenshots/branding-courses-desktop.png), [collapsed navigation](ui-ux/screenshots/branding-collapsed-desktop.png), [desktop authentication](ui-ux/screenshots/branding-login-desktop.png), [mobile catalog shell](ui-ux/screenshots/branding-courses-mobile.png), [mobile navigation](ui-ux/screenshots/branding-navigation-mobile.png), and [mobile authentication](ui-ux/screenshots/branding-login-mobile.png). These show Phase A only and do not demonstrate a catalog API or semester/GPA planner.
