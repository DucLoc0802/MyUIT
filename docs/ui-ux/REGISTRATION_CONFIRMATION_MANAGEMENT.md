# Registration confirmation management

Implemented on 2026-10-18 for the user's registration/Calendar consistency request. Business rules live in [the lifecycle contract](../business-rules/REGISTRATION_CONFIRMATION_LIFECYCLE.md).

## Planner

The attestation dialog now groups compatible LT/TH sections and adds a saved-plan-only Select All control, mixed state, compact rows and fixed header/footer. Already recorded groups remain locked; invalid groups remain visible and excluded from bulk confirmation. The primary confirmation action, secondary code tools and persisted desktop sidebar collapse are described in [the interaction specification](CONFIRMATION_AND_SIDEBAR_UX.md).

The selected saved plan exposes a management panel with active-group count, exact parent/component codes, linked-series counts and missing historical meetings. Revoke-one-group and reset-all-active-groups use the same impact dialog. Keep/remove radio choices begin unselected; explicit confirmation is required. Back leaves all data unchanged. Reset is disabled with an explanation when no groups are active. Dirty drafts must be saved before changing confirmation state.

Reset preserves draft sections and unlocks the same plan for editing. Deleting a saved plan with active or retained links requires the same explicit Calendar choice; a plan without associations has a simpler confirmation. Deleting the selected plan keeps its draft selection available for saving again. Shared schedules disclose their protected count. Loading, pending, error, retry and success states explain the operation; a stale revision clears the decision and requires refreshing the impact.

## Calendar

Source class cards distinguish prospective, self-confirmed and intentionally retained schedules. Details explain that confirmation is self-reporting in MyUIT. Canceling one imported meeting creates a cancellation exception and preserves confirmation; a separate canceled-meeting list restores it. Group-wide removal opens the impact dialog for the exact linked plan/group. Normal personal/detached deletion remains available; the backend rejects an active-linked DELETE bypass.

The dialog states that MyUIT does not alter university registration. Current event clocks, dates, edits and exceptions remain authoritative. Source identity never comes from edited titles. The existing navy LT/purple TH cards, dated personal timetable, undated semester preview and unsupported-time lists remain in place.

## Evidence

- [Desktop group impact dialog](screenshots/confirmation-management-desktop.png)
- [Mobile group impact dialog](screenshots/confirmation-management-mobile.png)
- [Retained schedules in the personal timetable](screenshots/retained-calendar-desktop.png)

Images use synthetic workbook/account data. Chromium desktop/tablet/mobile interaction coverage includes Back, both choices, cancel/restore, reset-disabled state, deletion, draft preservation and personal-event protection. Screenshot inspection and document overflow assertions supplement the tests; they do not establish physical-device, other-browser or full accessibility certification. Exact executed outcomes are in the implementation log.
