# UIT prospective timetable import

## Provenance and scope

On 2026-10-18 the owner supplied `TKB_KHDT_14-08-2026_1786696150_HK_1_NH2026 (1).xlsx`. It contains `TKB LT`, `TKB TH` and `Lưới phòng`. Only the first two are class catalogs. Workbook cells are data, never instructions or executable formulas. The original workbook and inspection output remain outside tracked source; the repository's small XLSX fixture contains synthetic classes only.

The owner explicitly confirmed 45-minute periods and CACHTUAN=2 meaning every other week, anchored to the Monday of the week containing NBD. Their supplied times override conflicting room-grid labels. They listed eleven period starts despite initially saying ten periods; all eleven supplied starts are retained.

| Period | Start | End   |
| ------ | ----- | ----- |
| 1      | 07:30 | 08:15 |
| 2      | 08:15 | 09:00 |
| 3      | 09:00 | 09:45 |
| 4      | 09:55 | 10:40 |
| 5      | 10:40 | 11:25 |
| 6      | 13:00 | 13:45 |
| 7      | 13:45 | 14:30 |
| 8      | 14:30 | 15:15 |
| 9      | 15:25 | 16:10 |
| 10     | 16:10 | 16:55 |
| 11     | 16:55 | 17:40 |

The sample's compressed TIET encoding uses digits 1–9 and 0 for period 10 (e.g. 67890). This mapping follows the five-period afternoon blocks in the supplied sample and is disclosed in the UI. `12` denotes periods 1 and 2; sequences `1213`/`121314` denote the unsupported evening periods 12–14. Ambiguous/nonconsecutive sequences are flagged instead of guessed. Period 11's start is retained in the profile, but no unsupported compressed encoding for it is invented. A fixed block ends 45 minutes after its final period starts, including the intervening scheduled breaks; blocks crossing the lunch gap require review.

## Row normalization

Find the header within the first 30 rows in each required sheet. Resolve named columns rather than fixed letters; preserve raw displayed cell values, sheet and row provenance. Preserve course/class codes, name, lecturer, credits, semester/year, teaching format and `MA LOP LT` linkage. Dates must be valid ISO or date-typed Excel cells. Never evaluate formulas or use cached results.

Pair comma-separated THU/TIET/PHONGHOC groups by position. One room can apply to multiple meetings; mismatched group counts require review. THU 2–8 maps to ISO weekday 1–7. CACHTUAN 1 is weekly; 2 is alternating. Do not default blank CACHTUAN on a fixed class to weekly. Expand only matching weekdays within inclusive NBD/NKT, at most a year. All UIT occurrences use `Asia/Ho_Chi_Minh`.

- HT1 is fixed only when the row supplies valid dates, day, periods and interval.
- HT2 always stays `lecturer_arranged`; never manufacture occurrences or claim a complete conflict check. Retain the row and optional linked theory code.
- Thesis/project/internship or other rows without day/period fields remain `unscheduled`.
- Unsupported periods, malformed dates, ambiguous schedules and missing intervals become `needs_review`, visible but not applicable. Never partly import a class whose other meeting is unsupported.

Actual workbook inspection: 643 theory-sheet rows + 528 practice-sheet rows = 1,171 distinct class codes. Normalized statuses: 1,019 fixed; 97 lecturer-arranged HT2; 42 unscheduled; 13 needing review (12 evening classes and SE310.R12 with missing CACHTUAN). Expanding all fixed rows yields 11,940 finite occurrences, but no account automatically receives them.

## HTTP workflow and persistence

1. GET `/timetable-imports/capabilities` describes the sample-specific `.xlsx` support, times, limits and conventions.
2. POST multipart `/timetable-imports` with `file` and `confirmedConventions="true"` parses and stores an owned catalog, without adding calendar events. File limit 2 MB; two required sheets, maximum 6,000 rows/sheet and 60 columns. At most two parse workers at once, 15-second timeout and 192 MB V8 old-generation limit per worker. Binary ZIP expansion/native memory is not fully bounded by the V8 limit; this is not a production upload-service certification.
3. GET `/timetable-imports/latest` restores the owner's newest catalog. No catalog returns an empty 200 response; the frontend treats it as null. Older catalogs can be revisited by uploading the same file; no full history selector exists.
4. POST `/{id}/preview` with 1–30 unique selected `codes` expands classes and returns occurrences/conflicts, unresolved codes and `sectionValidation` (validity, structured issues and credit summary). Compare half-open UTC intervals against selected classes and existing owned calendar events, including adjacent local dates for timezone differences. Preview never writes events. Invalid/incomplete component selections remain inspectable drafts.
5. POST `/{id}/apply` with the same shape atomically adds new selected occurrences and retains HT2/unscheduled selections. The union of previously applied and requested codes must satisfy the source-backed component rules below; invalid groups return 422 before calendar writes. Each request is bounded to 1,500 occurrences. Schedule conflicts warn without blocking this prospective insertion endpoint; imported-plan attestation separately rejects overlaps among attested classes. `registrationVerified` is always false.

Owner + digest uniqueness deduplicates identical file bytes with this parser/time profile. Apply serializes via an owned-row lock, records applied class codes and uses deterministic event IDs; concurrent retries cannot duplicate events. Deleting/editing a previously imported event does not cause a later same-file apply to recreate/overwrite it. An edited/re-exported workbook is a different digest and needs manual comparison; there is no cross-file reconciliation. Raw binary files are discarded after parsing; normalized/raw row data and provenance persist per account. Existing personal events/goals are preserved. Goal entries never become calendar events.

Imported schedules are a finite set of one-time class events, retaining exact alternating dates without changing the existing weekly recurrence model. Edit or cancel/restore individual imported dates in Calendar; deleting a schedule linked to active confirmation requires group management. Source-backed LT/TH structure is validated; the importer does not automatically register courses, verify enrollment, reserve seats, validate academic eligibility, infer HT labels from suffixes, exclude holidays or update from future school notices. Existing manual-plan APIs remain available and accept individual owned class event IDs, with imported provenance revalidation below.

## Registration workspace redesign

The UI now loads server-generated occurrences through GET `/{id}/schedule`, capped at 50,000 for this finite cache, and uses them for immediate draft preview. The existing selection-preview API automatically provides authoritative full-term conflicts and incomplete-schedule warnings after a 120 ms debounce. Newer source/selection requests invalidate older replies; removing a class immediately filters its blocks. A failed check keeps the draft visible and exposes retry without claiming successful validation.

Imported plans are now grouped tagged references inside the existing RegistrationPlan.sections JSON. Saving the plan does not call the legacy apply endpoint or change My Calendar. Only explicit subset attestation after official registration applies the chosen classes, in the same transaction as the saved per-section registered flags. HT2 remains unscheduled even when attested. Source catalogs, session-scoped unsaved drafts, saved plans and registered subsets have separate labels and persistence. No schema/migration was added for this redesign. The legacy apply API remains compatible with earlier integrations and still represents prospective insertion; the new UI does not use it to save drafts.

One alternative per course/teaching component is selected in the UI. Exact parent headings and compatible-practice hints preserve searchable, expandable course groups. Switching LT asks before dropping its incompatible TH; switching a practice alternative replaces that practice explicitly, without changing LT. Missing TH, absent LT, mismatches and source contradictions appear inline. The UI never automatically selects a new component.

## Exact LT/TH component rules

The pure shared rules live in `backend/src/timetable/section-groups.ts`; the frontend reexports these dependency-free functions rather than maintaining a second policy. Catalog reads normalize older JSON too. New catalogs and plan snapshots explicitly include `parentClassCode` and component metadata; no schema migration is required.

- Supported anchored grammar is `<course>.<letter+digits>[.<track>][.<positive practice number>]`. The course token must exactly equal the row's course code. Track tokens such as `TTNT`/`ANTT` remain part of the parent. `IS207.R11.2` belongs to `IS207.R11`; `IS207.R110.1` never does. Unsupported component codes require source review.
- `HT1`/`HT2`/`TH` or the source's `THUCHANH=1` identify practice, except explicit standalone project/thesis/internship formats (`ĐA`/`KLTN`/`TTTN`) which remain `other` regardless of their sheet flag. `LT` identifies lecture. A numeric suffix never supplies an HT badge. Standalone special rows do not receive an invented paired-LT requirement.
- A practice must have an existing lecture parent in the same catalog and course. An explicit `MA LOP LT` must equal the parsed parent; contradictory linkage blocks confirmation. The chosen lecture code must equal that parent, without prefix matching.
- A course with a source practice linked to an existing same-course lecture requires a practice selection for its lecture alternatives. This is structural evidence from this catalog, not an invented university-wide curriculum requirement. An alternative with no valid compatible practice remains incomplete. Lecture-only courses need no invented TH.
- At most one lecture and one practice per course can be confirmed; duplicate request codes are rejected. Invalid/mismatched/incomplete drafts may be saved, but their `validation.valid` is false. Source schedules needing review retain the existing selection rejection.
- Attestation validates the union of prior registered flags and the newly attested subset, then atomically inserts occurrences and sets flags. A required LT/TH pair must be attested together initially. Previously applied codes are also revalidated under the import lock, closing the legacy `/apply` bypass. Historical flags/events are never silently rewritten; an older invalid applied union requires manual review before further application.
- Legacy event-based plan preview/confirmation recovers imported class membership using deterministic event IDs from owned source catalogs, never editable titles or unsafe prefixes. Imported subsets must satisfy the same group rules. Unproven manually entered events do not receive guessed LT/TH identities. Runtime provenance uses explicit indexed owned source bindings. Startup legacy reconciliation alone expands historical applied source schedules and links only existing matching event IDs; it never recreates meetings or changes edits.

`SOTC` remains the raw value for each component. The workbook supplies no verified convention for combining LT and TH credits, so courses having practice rows return `credits:null`, and `creditSummary.complete` is false. The UI says the total is unverified, rather than taking a maximum or summing component rows. For lecture-only courses, a single consistent nonnegative numeric source value is counted once. `knownCredits` includes only such known course values; `components[].sourceCredits` preserves each selected row. None of these values represent earned credits or official academic eligibility.

Full-catalog inspection found eight `CE119.R11.*` HT1 rows without an LT parent in this file. These stay visible and saveable as drafts with source-review issues; the validator does not fabricate a parent or assert an official eligibility decision. Standalone special-format rows on the practice sheet remain usable without this invented requirement.

## Validation artifacts

Parser tests generate synthetic workbooks with paired meetings, alternating HT1, HT2, unsupported evening periods and invalid/formula cells. The additional synthetic `contracts/fixtures/section-groups.sample.xlsx` covers exact R11/R12/R110 parents, HT1/HT2 alternatives, lecture-only courses, contradictory linkage and cross-course mismatch. Unit, PostgreSQL HTTP and desktop/tablet/mobile browser cases verify incomplete draft persistence, missing/duplicate components, explicit LT switching, credit uncertainty and rejection of forged/direct/legacy confirmations. Dark navy LT and purple TH cards retain full course wrapping, actual badges, room, lecturer and row spans. Actual execution outcomes belong in `../IMPLEMENTATION_LOG.md`.

Excel workbook reading uses the pinned ExcelJS 4.4.0 API ([upstream documentation](https://github.com/exceljs/exceljs#reading-xlsx)). No Java implementation or academic calculation rules were added.

## Reversible confirmation

`selectedCodes` is historical application state, never an active enrollment claim. Direct prospective apply retains historical-union validation/suppression. Explicit plan attestation validates current confirmed/requested groups, reuses existing deterministic events and bindings, and can recreate a removed meeting only on explicit reconfirmation. It preserves existing event edits and cancellation exceptions. HT2 acquires no fabricated fixed meetings. Missing historical rows are disclosed as `missingSeries`, not silently repaired.

Revoke one exact group or reset active groups clears the corresponding snapshot flags and preserves all draft codes. Once no flags remain, the same plan can be edited again. Plan deletion considers retained as well as active group links and requires an explicit keep/remove choice where relevant. See [confirmation lifecycle](REGISTRATION_CONFIRMATION_LIFECYCLE.md).
