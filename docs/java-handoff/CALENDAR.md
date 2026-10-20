# Calendar handoff

## Week-scoped Calendar update (2026-10-19)

Personal Calendar creation now uses finite selected weekdays and reference periods in one visible week, via atomic retry-safe POST /events/week. Legacy clocks, locations, recurrence and confirmation links are preserved. Earlier generic clock/recurrence creation UI descriptions below are historical. No database migration. Current behavior, limitations and Java parity: [week-scoped Calendar rules](../business-rules/WEEK_SCOPED_CALENDAR.md).

## 1. Purpose

Store personal/class events with bounded weekly recurrence and occurrence exceptions.

## 2. User stories

View day/week/month ranges; create/edit/delete series; modify/cancel/restore a single recurring occurrence; see overlaps without blocking personal schedules.

## 3. Rules

Exact date-only and HH:mm wall times; start<end. Weekly ISO weekdays 1–7 are unique; nonempty weekdays require recurrence end within two years of start. No overnight single event; split at day boundaries. One-time events have no recurrence end. Editing a series date/recurrence resets its exceptions transactionally and must be disclosed by UI.

## 4. Entities

CalendarEvent: owner, title, category (personal/study/meeting/class), date/start/end, timezone, location/description, weekdays, nullable recurrenceEnd. EventRecurrenceException: event/date, cancelled, optional override title/start/end/location.

## 5. Relationships

User 1:N event; event 1:N exceptions with unique `(eventId,date)`. Cascade exceptions on series deletion. Do not create a database row for every recurrence. Index owner/date and exception unique keys.

## 6. API

GET/POST `/api/v1/events`; GET/PATCH/DELETE `/events/{id}`; PUT/DELETE `/events/{id}/exceptions/{date}`. GET list requires from/to inclusive <=366 days, and returns `{items,conflicts}`. The list contains expanded occurrences; GET individual event returns the raw series and exceptions.

## 7. Request examples

`{"title":"Lớp nhập tay","category":"class","date":"2026-10-05","start":"09:00","end":"10:00","weekdays":[1,3],"recurrenceEnd":"2026-12-16"}`. Cancel one date: `{"cancelled":true}`. Move its time: `{"start":"11:00","end":"12:00"}`. Restore via exception DELETE.

## 8. Responses

Occurrences include seriesId, occurrenceDate, composite id, effective title/start/end/location, date, timezone, description/category, recurrence metadata and UTC startsAt/endsAt. `modified` indicates an exception. Conflicts identify pairs of occurrence IDs. Raw series uses JSON ISO timestamps for PostgreSQL DATE fields; expanded occurrence date fields are ISO date-only.

## 9. Validation

Title <=120, location <=200, description <=2,000. Exception date must be an actual occurrence; effective times must be ordered. All ownership and body constraints apply server-side.

## 10. Errors

401/403 session/CSRF, 404 missing/cross-owner, 422 invalid period/weekday/time/range/exception. Deletes return 204. Exception restore is idempotent. Invalid personal overlaps are warnings, not request failures.

## 11. Security

Scope every event/exception to authenticated ownership. Derive timezone from account when creating a series, retain it for that series. Compare actual instants for cross-zone conflicts; never compare only time strings across zones.

## 12. Edge cases

Touching intervals do not overlap (half-open intervals). Include recurrence end date if selected weekday. Individual cancellation preserves other dates. Exception edits merge omitted overrides. A timezone is stored per series; the UI shows its wall time and must label it when different from account timezone.

## 13. Tests

`calendar.rules` unit tests and real PostgreSQL HTTP scenarios cover expansion, half-open overlaps, changes/cancellations/restore, range bounds, ownership and bad times. Add DST/zone-policy acceptance tests for broader international support; initial UI is Vietnam-focused.

## 14. Decisions

Bounded weekly recurrence is sufficient for v1; no arbitrary RRULE parser. Personal overlaps allowed; registration plan validity is stricter. Learning goals never automatically become calendar events.

## 15. Optional imported class provenance

Current GET list and GET individual responses can additionally include read-only `importedClass` containing source import/class/course/parent identifiers, course name, component/format, lecturer, source periods/clocks/date and effective start/end dates. See the generated response schema for exact names. Do not accept these fields in event mutation DTOs or infer them from a user-editable title.

Nest now persists explicit owned source/group relations through the lifecycle migration. Startup reconciliation inspects historical applied imports and matches only existing deterministic event IDs. The ID algorithm uses SHA-256 of UTF-8 compact JSON `[importId,code,date,meetingIndex]`, first sixteen digest bytes, version-4/variant UUID bits, then standard UUID formatting. Keep this algorithm stable for existing imported records. Java parity needs equivalent explicit relations, uniqueness, ownership, shared-row protection and startup reconciliation without trusting client snapshots. Runtime metadata reads use indexed bindings; startup history expansion is not a bulk-history performance guarantee.

Metadata supplies display information only. Current stored date/start/end/timezone/location/title and exception overrides remain authoritative; deleted events stay deleted and missing dates are never regenerated by reads. The frontend uses original periods only while clocks/UIT zone still match, otherwise only exact reference-clock inference or an outside-grid representation. Imported classes share the planner's navy LT/purple TH card across dated period/full-calendar views. Plain manual classes remain usable without guessed source data. Goals do not enter Calendar.

Required parity cases: previously applied pair yields correct code/format/lecturer/periods in event reads; matching manual title yields no source metadata; cross-owner event/catalog reads leak nothing; posted forged metadata is rejected; changed clock/date/location/title persists while original source metadata remains a reference; deletion and future empty ranges do not resurrect source meetings. Existing recurrence/exception/conflict cases remain mandatory. No Java source was added.

## 16. Acceptance

Java returns equivalent occurrence sets and conflict pairs for shared inputs. Reproduce transactions/unique constraints with its own migrations, not the Nest/Prisma implementation.

## Confirmation and cancellation parity

Implement the [lifecycle contract](../business-rules/REGISTRATION_CONFIRMATION_LIFECYCLE.md) and current OpenAPI with Java-owned migrations/transactions. Active confirmation blocks ordinary event DELETE with 409. Cancel a finite imported occurrence through the exception API without clearing registration flags; expose it separately as `cancelledOccurrences` and restore by deleting that exception. Group-wide removal must require explicit revoke plus remove and protect other plans/groups. Keep retained metadata after plan deletion, preserve edited current values on reconfirmation and never regenerate source events during reads. Acceptance includes cancel/restore, shared plans, stale revisions and transaction rollback on a failed linked deletion. No Java code was added.
