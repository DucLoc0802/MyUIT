# Visual system and Learning Goals refinement

## Audit and hierarchy

The existing CSS classes in `globals.css` form the shared button system; `ui.tsx` supplies AddButton, Modal and page helpers. No new component library or parallel mechanism was added. Primary save/create/confirm actions remain solid blue. Weak gray secondary borders become blue outlines; tonal actions use a distinct blue tint. Navigation remains ghost; goal-card edit/notes/calendar utilities have 40px tinted targets. Existing disabled attributes still represent unavailable dates, pending writes, missing prerequisites and read-only completed goals. There is no implemented dark theme. The attachment contains text only, without separate screenshots.

Primary/hover/active tokens: #1646C8 / #123DAE / #0E3595. Navy: #15386D. Authenticated content: #F4F8FF; white card borders: #DCE5F1; shared panel headers: #F1F6FF. Sidebar, global header and dialog overlays retain their surfaces. Success: #23815B, hover #1D6B4B. Outline: blue text, #9BB7F0 border. Tonal: #E8F0FF, #B9D2FF border. Focus is explicit; disabled fading is reserved for unavailable controls. Destructive confirmations remain solid red and ordinary deletion remains text danger.

Shared styles cover Overview, Calendar, Registration, Course Catalog, Academic Planner, Goals and Settings without restructuring pages. Route styles preserve navy lectures, purple practices, teal personal events, navy academic profiles and teal/amber semester headers. Persisted Settings switches remain unchanged. No automatic calendar events or percentage progress were added.

## Goals and notes

Cards retain their structure, three statistics and seven-day strip. Streak flames are orange with darker orange values. Check-in is solid green before/after attendance. The completed control retains its existing toggle behavior: clicking removes attendance while keeping notes/ratings. `aria-pressed` and its tooltip explain the action. Completed goals retain read-only controls and reviewable history.

Daily labels/shortcuts say **Ghi chú**. The exact placeholder is **Hôm nay tôi đã học được mục A, hiểu được cái B**. The textarea is full width, at least 132px tall, padded and vertically resizable. The existing API-compatible 10,000-character limit remains. Saving notes never implicitly checks in.

Assessment stays optional: 1–3 red, 4–7 amber, 8–10 green. Selected choices are solid with bold underlined white numbers, providing a non-color cue. The mutually exclusive toggle-button group supports Tab/Space/Enter, exposes `aria-pressed` and permits selecting the same number again to clear. Visible instructions explain clearing and the score's subjective meaning. Mobile keeps five choices per row and 44px targets.

Both calendars use `dayPresentation`, layered over unchanged `dayState` and stored daily entries. Checked days use the actual rating band or blue unrated attendance. Low-rated check-ins have a checkmark and stronger border, distinct from pale-red missed past days. Unchecked today stays neutral; future/out-of-range/post-completion unavailable days stay neutral and disabled. Dates/completion boundaries respect the configured timezone. Notes-only ratings never fabricate attendance. Date labels/tooltips include attendance and actual scores; the expanded calendar has a compact wrapping legend. No score is inferred from null data.

## Verification and limits

Actual results are recorded in the [implementation log](../IMPLEMENTATION_LOG.md). Current captures use `screenshots/visual-goals-*` filenames. Browser validation uses demo mode because local PostgreSQL and Docker are unavailable; it does not verify real API persistence. API contracts, database schema, persisted entities, authoritative statistics and lifecycle business rules are unchanged. Existing real-API regression selectors were updated for visible terminology, but require the database to execute.

Current visual references:

- [Desktop goal details](screenshots/visual-goals-desktop.png), [mobile goal details](screenshots/visual-goals-mobile.png).
- [Desktop notes and assessment](screenshots/visual-goals-desktop-notes.png), [mobile notes and assessment](screenshots/visual-goals-mobile-notes.png).
- [Desktop calendar](screenshots/visual-goals-desktop-calendar.png), [mobile calendar](screenshots/visual-goals-mobile-calendar.png).

Measured normal-text contrast: white/primary 7.65:1, white/success 4.81:1, low assessment 5.30:1, medium assessment 6.37:1, high assessment 6.49:1 and white/selected amber 5.02:1. These are targeted AA checks, not formal accessibility certification. Demo-only registration/academic account gates cannot substitute for authenticated workspace review; real API reload/persistence and the historical HTTP integration suite remain unverified in this environment.
