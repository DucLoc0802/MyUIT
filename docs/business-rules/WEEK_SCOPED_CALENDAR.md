# Week-scoped period events

Latest owner decision: 2026-10-19. This supersedes the generic clock/recurrence creation form on Personal Calendar. It does not change existing stored events or the registration confirmation lifecycle.

## User flow and preservation

Personal Calendar defaults to Week. Today, previous/next and the visible range remain primary; the date input is inside the secondary Choose week popover. Day and Month remain lighter alternate scopes for the same data. Page-scoped soft blue surfaces and clearer weekday/period hierarchy do not restyle registration or other pages.

New events contain title, category, selected ISO weekdays in the anchored week, inclusive start/end period and optional description. The form states the actual Monday–Sunday interval; Day/Month entry anchors to the week of the selected date/clicked day. Empty-cell creation preselects its day/period where the reference boundary is known. At least one weekday and a valid inclusive 1–10 period interval are required. End may equal start. Selecting a range across lunch is allowed, but its continuous start-to-end clock interval and inclusion of lunch are disclosed. Conflicts warn without blocking personal saves.

Selected weekdays become separate independent CalendarEvent rows on finite local dates, with empty recurrence weekdays and null recurrenceEnd. No future-week occurrence, goal check-in, registration or academic result is created. Each saved date can subsequently be edited/deleted independently; there is no hidden recurring series or persistent multi-date group editor.

Existing clock times, locations, descriptions, recurrence rules and exceptions remain stored. Existing event editing displays its fixed date and period selectors. If its clock interval does not exactly match both reference boundaries, both selectors initially preserve the saved interval. A user must deliberately select both boundaries before changing it; title-only edits retain exact clocks and location. The page no longer provides clock/location/recurrence inputs. Legacy occurrence/whole-series scope controls, cancel/restore, confirmation provenance and linked-class protections remain. Editing a whole legacy series keeps its original recurrence dates/weekdays unchanged.

There are only ten owner-supplied daytime reference periods. No evening period numbers are invented. Old evening and arbitrary-time events remain visible, editable with saved-clock preservation and deletable; their two-row evening display/overflow remains. New evening creation controls are omitted because the new form cannot truthfully map an evening event to periods 1–10. The separate legacy REST endpoints still support clock events and recurrence for compatibility, but the Calendar page does not expose the former creation UI.

## API

`POST /api/v1/events/week` requires normal session/CSRF/origin protections. Body:

```json
{
  "requestId": "94183b7d-414c-4435-b328-f8ad7b5ac83c",
  "weekStart": "2026-10-19",
  "weekdays": [1, 3],
  "startPeriod": 2,
  "endPeriod": 4,
  "title": "User-supplied title",
  "category": "study",
  "description": "Optional user text"
}
```

weekStart must be a real ISO date that is Monday; weekdays are unique integers 1–7 (one to seven entries); period numbers are integers 1–10 and end >= start. Existing title/category/description limits apply. Unknown fields are rejected. The configured account timezone applies to each local date.

The canonical period reference now lives in `backend/src/calendar/academic-periods.ts`; the frontend re-exports it and retains its existing inference function. Source-imported clocks remain authoritative. This is shared presentation/product configuration supplied by the owner, not a new assertion of official UIT class intervals.

Response 201: `{items: CalendarEvent[]}` ordered by date. All rows are written within one transaction holding the existing owner lock. No migration or schema extension. Full-dataset exports already include these ordinary dated events without format changes.

The compatibility registration-plan DTO now accepts valid UUIDs beyond version 4 because new retry-stable event IDs use version-5-shaped UUIDs. The same owned-class lookup remains mandatory; this change does not permit foreign events, bypass conflicts or create an official registration. A regression test links a newly created manual class to an existing calendar-source plan.

For a retry of the same payload, retain requestId. Per-date UUIDs are derived from owner ID + request UUID + weekday with SHA-256 and fixed UUID version/variant bits. Concurrent identical retries return the same row IDs and do not duplicate events. Matching existing rows are read, never overwritten; mismatched/partially missing batches return 409. Different data should use a new request UUID; the form retains its token for an unchanged payload after a lost response. This is finite creation idempotency, not a permanent request-history ledger: after all generated rows have been deliberately removed, replay can create them again. No offline replay queue is implemented.

Validation errors return 422; CSRF/authorization failures retain existing envelopes. A successful save followed by list-refresh failure closes the form and reports the saved result, avoiding a second creation attempt. The HTTP operation does not reject overlapping personal events; the normal list response continues to supply conflict pairs.

## Verification and Java parity

Unit tests cover ISO week boundaries across months/years, inclusive single periods, breaks and invalid intervals. HTTP tests cover invalid/empty/duplicate inputs, Monday validation, concurrent retries, owner isolation, no subsequent-week expansion, unchanged legacy recurrence/clocks, and rollback of every day if one row fails. Browser tests additionally simulate a committed POST with a lost response, then retry from the retained form, confirming exactly the intended rows remain.

A Java implementation should use LocalDate/DayOfWeek in the configured timezone, the identical fixed period reference and deterministic ID derivation, and one transaction/owner lock. Use the existing CalendarEvent schema and preserve legacy endpoints/exception lifecycle. See generated OpenAPI and the implementation log for actual execution results; no Java code is included.
