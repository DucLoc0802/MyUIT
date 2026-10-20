# Implemented calendar rules

## Week-scoped Calendar update (2026-10-19)

Personal Calendar creation now uses finite selected weekdays and reference periods in one visible week, via atomic retry-safe POST /events/week. Legacy clocks, locations, recurrence and confirmation links are preserved. Earlier generic clock/recurrence creation UI descriptions below are historical. No database migration. Current behavior, limitations and Java parity: [week-scoped Calendar rules](WEEK_SCOPED_CALENDAR.md).

- Dates are strict ISO calendar dates; wall times are zero-padded 24-hour HH:mm. Single-day intervals require start<end; overnight activities must be split. Personal/class events do not require an academic profile or university identifiers.
- Category is personal/study/meeting/class; class includes manual classes and user-attested prospective timetable imports, never independently verified enrollment. Goals never auto-create events.
- A series stores its creation user's IANA timezone; occurrence responses include both wall times and UTC timestamps. Conflicts compare UTC instants using half-open intervals, so adjacent events are allowed.
- Weekly recurrence uses unique ISO weekdays 1–7 and an inclusive end date bounded to two years. Event list queries are inclusive and limited to 366 days. No infinite expansion or per-occurrence database duplication.
- Exceptions are keyed by event/date. Cancellation hides only that occurrence. Override fields merge with the series; omitted fields keep their prior override. Exception DELETE restores base behavior idempotently.
- Exception dates must be real occurrences and belong to the authenticated owner. Series date/recurrence changes reset exceptions in the same transaction. The UI must disclose this when editing a whole series.
- Personal overlaps warn and remain savable. Class-plan previews surface conflicts; conflicting selections may be saved as drafts but cannot be confirmed as valid.
- Calendar API data is owned by the authenticated session; missing/cross-owner IDs return 404. Every mutation requires CSRF protection. Exact routes/shapes are generated in OpenAPI.
- Broader international scheduling (notably explicit ambiguous DST selection) is outside the initial Vietnam-focused UI. Never silently claim comprehensive arbitrary recurrence or timezone UX support.

## Unified personal timetable

The Personal Calendar has one Week/Day renderer, PersonalTimetable, using the existing owned, API-expanded event list. Week includes Monday–Sunday; Day contains only the selected actual date. The separate hourly mode and outside-period list no longer exist. Month retains compact date/title chips, three per cell plus complete-day overflow, and uses the same read range/data source. No view navigation creates records.

University classes retain source code/course/component/lecturer metadata, current occurrence room and approved navy/purple UniversityClassCard content. The shared TimetableCard provides centered geometry, variants, labels and keyboard behavior; TimetableEventCard renders personal activities in dark teal and manual classes in navy, without invented academic fields. Personal cards include actual start/end clocks, with full information in the existing details/edit dialog. Short crowded slots open a complete, selectable list; larger shared slots stack up to three cards with overflow. This grouping is presentation, not registration validation.

Ten reference academic rows remain authoritative labels. Unedited source-backed classes retain source period positions; altered/custom intervals use actual clock overlaps. Personal events touch the academic reference rows overlapped by their half-open actual interval. Cards denote an approximate reference region, never a continuously scaled hourly axis. Their clocks are not rounded or rewritten. A 07:00–11:00 activity occupies the morning region with 07:00–11:00 displayed explicitly. Multiple events in a shared region are compact stacks, not individual duration measurements.

An interval wholly outside academic reference rows uses an integrated row in its actual day column: 00:00–07:30, 09:45–10:00, 11:30–13:00, 15:15–15:30 or 17:00–18:00. Such rows appear only when needed in the displayed date range. They are reference slots, not additional academic periods. Native spans include any inserted gap rows between touched periods. Source strings, original timestamps, event IDs, recurrence links and confirmation bindings remain intact. Sunday follows identical rules. Every active event is assigned once to daytime or evening; no secondary event store exists.

Empty cells open the existing event form with the selected date and reference start/end as editable suggestions. Arbitrary actual times and categories are allowed. All creation/update/delete/recurrence operations retain current NestJS validation, ownership and registration protections. Errors and recoverable reads remain visible. Learning Goals never enter this timetable automatically.

## Integrated evening presentation

The 18:00 threshold remains presentation only. Events starting at/after 18:00 or ending after 18:00 belong wholly to evening; ending exactly at 18:00 remains daytime. Thus 17:30–18:30 appears once in the integrated evening rows with its actual time, not split or duplicated. There are exactly two visible rows per actual displayed date, including Sunday, and overflow opens all activities of that date. There are no academic period numbers or hourly axis labels in evening. Dark centered cards, details/editing and recurrence use the same components/data as daytime. See [UI decisions](../ui-ux/EVENING_AND_ATTRIBUTION.md).

## Confirmation lifecycle

Source metadata includes `confirmation.state` (`imported`, `confirmed`, `retained`) and active group/plan references. This is MyUIT self-reporting, never verified enrollment. Calendar rows linked to any active confirmation reject direct DELETE with 409; users cancel one occurrence or manage the complete exact LT/TH group with an explicit keep/remove choice. Manual and detached events retain normal deletion.

Finite imported one-time meetings support cancellation exceptions too. GET events returns active `items` and a separate `cancelledOccurrences` list of source-backed occurrences in the requested range. The latter supports restore without reintroducing canceled rows into the active timetable/dashboard. Cancel/restore never changes confirmation flags. A deliberately moved date remains the current event date; original source dates remain provenance only.

Group revoke/reset and plan deletion use the transaction and shared-calendar protections in [the lifecycle contract](REGISTRATION_CONFIRMATION_LIFECYCLE.md). Keeping schedules retains explicit provenance after plan deletion. Removing schedules deletes only removable linked rows and their exceptions, including edited rows after disclosure. Other groups/plans and unrelated personal/prospective events are protected.

## Academic timetable visual parity (current)

The personal academic grid shares the registration planner's class-card and period-label components. It displays current occurrence location and source course/code/component/lecturer without deriving missing metadata. Rows use the existing period classifier and native spans; no import timestamps, source periods, event IDs or confirmation bindings change. Real dated occurrences remain the only source of weekly classes. Changes to one occurrence do not revoke a registration group. Reference clock labels intentionally do not overwrite imported original clocks. The former separate full/hourly mode and outside list were superseded by the unified timetable described above. Semester registration remains undated Monday–Saturday and was not redesigned.
