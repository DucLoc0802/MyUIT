# Weekly Calendar refinement

Implemented on 2026-10-19. See [behavior and API rules](../business-rules/WEEK_SCOPED_CALENDAR.md) for finite week creation, period boundaries and preservation of existing events.

The Calendar has a route-scoped pale blue background, white controls, a blue weekday header and bold period labels. Week remains the default. The date picker is secondary to Today, week arrows and the visible interval. New-event fields are title, category, selected weekdays in that interval, inclusive start/end period and optional description. Overlap warnings remain visible and allow personal saves.

Actual Chromium captures use synthetic API-backed accounts and events. The mobile timetable scrolls horizontally within its container; its modal scrolls internally to reach the title and footer. The form captures show the overlap warning after correcting validation errors, before saving.

| Viewport    | Timetable                                          | Event form                                                   |
| ----------- | -------------------------------------------------- | ------------------------------------------------------------ |
| 1440 x 1000 | [Desktop](screenshots/calendar-weekly-desktop.png) | [Desktop form](screenshots/calendar-weekly-form-desktop.png) |
| 1366 x 900  | [Laptop](screenshots/calendar-weekly-laptop.png)   | [Laptop form](screenshots/calendar-weekly-form-laptop.png)   |
| 820 x 1180  | [Tablet](screenshots/calendar-weekly-tablet.png)   | [Tablet form](screenshots/calendar-weekly-form-tablet.png)   |
| 390 x 844   | [Mobile](screenshots/calendar-weekly-mobile.png)   | [Mobile form](screenshots/calendar-weekly-form-mobile.png)   |

Desktop and mobile timetable/form captures were opened for visual inspection. Automated flows ran at all four widths. These are Chromium viewport checks, not physical-device or formal accessibility certification. Executed validation and remaining boundaries are recorded in the [implementation log](../IMPLEMENTATION_LOG.md).
