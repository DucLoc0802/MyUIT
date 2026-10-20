# Grouped confirmation, action hierarchy and collapsible navigation

## Scope and implementation

The 2026-10-18 refinement improves existing registration confirmation and navigation. No Nest endpoint, schema, academic rule, official enrollment integration or dependency was added.

`RegistrationConfirmationDialog` renders one checkbox per course's saved registration group. It validates only saved section codes against the full owned catalog through the existing shared `selectionValidation`; it never selects the entire uploaded workbook or fills missing LT/TH. Complete pairs are inseparable, lecture-only courses remain independent, and incomplete/mismatched/duplicate/source-review groups remain visible with explanations and disabled selection. Multiple competing sections of a course cannot become valid bulk candidates. Exact parent/course validation remains authoritative on the backend.

The master checkbox operates on eligible, not-yet-recorded groups and supports none/all/native indeterminate states. Group and new-section counts update immediately. Recorded codes are always retained; fully recorded groups are checked and locked. Partially recorded historic groups retain their existing codes when newly selected groups are cleared. The final action requires new valid selections and no known overlaps between selected source meetings. HT2 remains explicitly without fixed hours; choosing groups does not write anything until the user submits.

The optional framed `Modal` layout keeps title/description, master checkbox and summary in a fixed header. Only the middle body scrolls; the footer is outside that scroll region and always contains Cancel and Confirm. Maximum height follows the dynamic viewport, with mobile padding and touch-sized actions. Existing Radix focus trapping, Escape dismissal, pending dismissal prevention and focus return remain in place. Other modals retain their existing unframed behavior.

## Action hierarchy

The registration opener and final confirmation use the existing primary brand token (`--brand`, currently #1048C8), white text and CircleCheck. White against this brand color has a computed sRGB contrast ratio of 7.55:1. The code/script trigger uses the reusable secondary-blue variant with brand-soft background, brand text/border and Code2. Hover/focus, pending and clearly reduced disabled states use the existing design system. Code export/paste/script behavior is unchanged.

## Sidebar preference and layout

Desktop widths are 240px expanded and 72px collapsed. The toggle stays available next to/below the brand. Collapsed navigation keeps icons, an active-page state, accessible names, account/logout controls and portal-based hover/focus tooltips that can be dismissed with Escape. Explicit tooltip descriptions are associated with their controls. The content margin and desktop sidebar width share `--sidebar-width`; toast positioning follows the same token. No unused expanded-width gutter remains.

Preference key `myuit:sidebar:collapsed` lives in localStorage only. A static synchronous root-head script sets the HTML preference attribute before paint; CSS immediately applies the correct width/label visibility. The HTML attribute alone uses hydration-warning suppression. `useSyncExternalStore` supplies matching server hydration state and then reads the current document preference; same-page and storage events update controls without a layout-width flash. Denied storage is caught: the toggle still works for the current document, but persistence requires available browser storage. No database preference or cookie was introduced.

At 960px and below, the existing Radix mobile drawer remains full-label navigation with a focus trap and Escape/close controls. Collapsed desktop preference does not consume a mobile rail or hide drawer labels. Main content keeps zero sidebar margin on mobile. Calendar periods, course selection/preview layout and other pages retain their existing responsive behavior.

## Files

- Components: `app-shell.tsx`, `sidebar-hint.tsx`, `ui.tsx`, `plans-view.tsx`, `registration-confirmation-dialog.tsx`.
- Styles: `app/globals.css`, `registration-confirmation.css`, `registration-planner.css`.
- State/rules: `app/layout.tsx`, `lib/sidebar-preference.ts`, `lib/confirmation-options.ts`, `lib/confirmation-options.test.ts`.
- Browser acceptance: new `e2e-api/confirmation-ux-sidebar.spec.ts`; existing code-tools, lifecycle, personal-timetable, section-groups and timetable scenarios updated for group controls and final action wording.
- Documentation: README, feature status, registration confirmation/planner UI specifications, this document and the implementation log.

## Validation and evidence

Pure-rule cases cover complete pairs, lecture-only/HT2, saved-only selection, incomplete/mismatched/duplicate/missing/review source groups and already recorded groups. The browser scenario uses a synthetic 12-course catalog and a saved 22-section plan containing 11 valid groups and one incomplete group. It exercises all/none/partial selection, Space, untouched server state before submission, a lecture-only commit followed by bulk paired confirmation, locked recorded groups, a simulated 503/retry, fixed header/footer geometry, Escape/focus return, desktop resizing/persistence/navigation/tooltips, mobile drawer and absence of page overflow/hydration errors.

Selected synthetic screenshots:

- [Desktop grouped confirmation](screenshots/grouped-confirmation-desktop.png)
- [Mobile grouped confirmation](screenshots/grouped-confirmation-mobile.png)
- [Collapsed desktop planner](screenshots/collapsed-sidebar-planner.png)

The browser checks verify 72px width during sampled early frames on refresh and a wider timetable after collapse. They do not establish every browser's paint behavior, physical-device behavior or a complete accessibility certification. Exact executed totals and diagnostics are recorded in the implementation log.
