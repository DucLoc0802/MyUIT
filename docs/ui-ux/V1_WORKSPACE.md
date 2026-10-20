# Consolidated v1 workspace inspection

Historical Academic Planner presentation: superseded by the [single-column Academic Planner refinement](ACADEMIC_PLANNER_REFINEMENT.md). The Settings evidence below remains relevant. Original raw records are now accessible through focused reconciliation rather than a second results table; curriculum references remain in the semester picker and independent catalog.

The Academic Planner reuses existing structured profile controls, with the compact saved summary above the personal semester tables. Curriculum references and original raw records remain available below; no automatic conversion occurs. Desktop pairs two semesters and reserves a compact sticky summary area. Credit cells explicitly override the application's historical wide second-column minimum, so actual/expected grades and edit controls fit at 1440/1366 pixels. Mobile stacks semesters and uses a bounded scroll region where needed. The course picker is a searchable multi-selection dialog with manual fallback and explicit repeat confirmation.

Settings has three sections: real in-app preferences, export and separated irreversible personal-data deletion. Switches expose role/checked state, support Space/keyboard focus and persist to the account. Deletion needs an exact phrase and password in a separate modal; cancellation does not mutate data. Account deletion and automatic backup restore are not offered.

The Overview contains the requested H1, an explicitly editorial daily sentence and exactly two functional sections: all today's Calendar events and active goals. Event status and goal check-in remain separate from mastery or academic results.

Chromium interaction coverage uses synthetic test accounts and actual NestJS/PostgreSQL APIs. Final test execution and limitations are recorded in the implementation log. These screenshots demonstrate UI behavior, not official student data, UIT endorsement, real-device coverage or accessibility certification.

| View             | Desktop 1440px                                 | Laptop 1366px                                | Mobile                                       |
| ---------------- | ---------------------------------------------- | -------------------------------------------- | -------------------------------------------- |
| Semester planner | [Desktop](screenshots/v1-semester-desktop.png) | [Laptop](screenshots/v1-semester-laptop.png) | [Mobile](screenshots/v1-semester-mobile.png) |
| Settings         | [Desktop](screenshots/v1-settings-desktop.png) | [Laptop](screenshots/v1-settings-laptop.png) | [Mobile](screenshots/v1-settings-mobile.png) |

The latest flow additionally checks weighted credits against reviewed reference values, invalid numeric grade recovery, expected-grade precedence, conditional outcomes with unknown credits, saved preferences controlling actual Overview hints, reduced-motion CSS persistence, renamed display name preserving academic profile, journal export without check-in and transactional deletion preserving the account.
