# Registration confirmation lifecycle and Calendar integrity

## Audit before implementation — 2026-10-18

Imported plans currently store registered flags in RegistrationPlan.sections JSON, while TimetableImport.selectedCodes records previously applied source codes. A shared SHA-256-derived event UUID connects an import/code/date/meeting to a finite one-time CalendarEvent. Calendar source metadata is recovered from this identity, never titles. No persisted relation connects a plan's LT/TH confirmation to an event; multiple plans can refer to the same deterministic source event. Plan deletion currently preserves all Calendar rows without an explicit choice. Calendar deletion physically removes one-time imported events without updating plan flags. Reconfirming a removed event is suppressed by historical applied codes. These gaps prevent safe reversible confirmation.

## Implemented relationship contract

Add an owned-source Calendar binding, a per-plan confirmation group and a many-to-many group/binding join. Existing source IDs and one-time event scheduling remain stable. Exact validated parent plus course determines a group; standalone/lecture-only rows do not acquire invented practice. An additive migration is necessary for enforceable relationships and shared-event protection; JSON flags alone cannot express this lifecycle safely.

Active groups are self-reported MyUIT confirmations, never university enrollment proof. Calendar bindings distinguish prospective import, active confirmation and retained-after-revocation state. Useful source metadata survives plan deletion or revocation with schedules kept. Other plans' bindings protect shared events from removal. Startup reconciliation attaches legacy source events/flags by exact deterministic identities without changing event edits, deleting data or manufacturing missing source meetings.

Revoke-one-group and reset-all-active-groups preserve draft sections and clear the matching flags in the same transaction as Calendar keep/remove choices. Plan deletion considers active and retained linked schedules. A fresh impact preview reports affected groups/sections/series, removable/shared schedules and a revision token; stale destructive decisions require reviewing current data. Requests serialize by owner and plan/import row locks. Retries do not duplicate events or repeat removal against a newly unrelated schedule.

Canceling a single linked occurrence uses a recurrence exception, including a finite imported one-time meeting. It keeps confirmation active and can be restored. Removing a whole linked schedule requires explicit group management; plain DELETE cannot silently bypass active confirmations. Detached/manual events retain normal deletion semantics. Explicit reconfirmation can recreate removed generated events while reusing retained/edited/cancelled existing ones without overwriting them. Historical direct apply remains prospective and does not certify enrollment.

These operations affect MyUIT only and never contact or modify official university enrollment. Endpoints and conditional request bodies are documented in [API guidelines](../api/API_GUIDELINES.md); relations and migration/reconciliation are documented in [database design](../architecture/DATABASE_DESIGN.md). Executed validation and remaining limitations are recorded in the implementation log.

## Retry and historical-data details

All affected rows commit in one owner-serialized PostgreSQL transaction. Impact hashes include current event edits/exceptions, references and monotonically advancing group transition timestamps. A failed write rolls everything back. Already inactive revoke retries are no-ops; stale requests after reconfirmation reject 409. Deleting an already absent plan returns 404. No default keep/remove option is preselected in the UI.

Inactive kept group links and exact event UUID snapshots in other legacy plans protect schedules. Removal detaches only affected groups' joins; other confirmed/retained plans remain unchanged. A deleted plan has no remaining confirmation group records; standalone retained source bindings remain useful provenance. `selectedCodes` is historical apply state, not current confirmation. Missing imported-plan meetings are counted as `missingSeries`; canceled meetings still exist and are not counted as missing. Users may revoke then explicitly reconfirm to recreate missing rows; cancellation exceptions survive.

The migration adds associations without rewriting old schedules. Reconciliation can run repeatedly at startup, linking existing source events and historic registered flags only when no stored group exists. It never recreates meetings or reactivates revoked groups. General mixed-zone/DST UX, large-history startup performance and physical-device/browser certification remain outside this change. No university portal was accessed.
