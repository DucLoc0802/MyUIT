# Registration workspace refinement

Implemented on 2026-10-19 as a bounded refinement of the existing registration workflow. No backend, database, import parsing, LT/TH eligibility, conflict detection, saving, confirmation or Calendar handoff logic changed.

## Visual hierarchy and state

The registration route uses a #F4F8FF page surface. The existing heading, back link, saved/save actions and source metadata share a compact #EAF3FF control surface with a #D8E6FF border and 16px radius. Content panels remain white. Four compact definition-list tiles replace the old inline status strip: selected classes, source credits, saved/draft status and self-confirmation. Text labels accompany all semantic colors. Blue represents selection/saved state, green represents source-credit totals/self-confirmation and amber represents unsaved or unavailable data.

The code/script utility has a #EAF2FF fill, #B9D2FF border and #1D4ED8 text. Its actions are unchanged. The left panel has a labeled blue header, separated search/filter region, visible option counts, expanded/collapsed surfaces, selected-row blue accents and explicit group badges. Missing LT/TH or unsupported groups use amber; sufficient source-backed component selections use a restrained green cue. These badges summarize the existing validator; they do not imply conflict-free schedules or verified enrollment. Group selection counts use the whole draft even when a filter hides another selected component.

The existing semester timetable retains its original navy/purple blocks, reference periods, exact source clocks and detail interactions. A #F1F6FF header, #DCE8F8 border, descriptive subtitle and selected-count badge frame the preview. Desktop/laptop keep the existing two columns. Tablet/mobile retain selection/preview tabs, with a two-column summary grid. Route-scoped surfaces do not affect other pages after client navigation.

## Honest credit display

`selectedSourceCredits` in `frontend/src/lib/registration-planner.ts` sums the SOTC row values for unique selected class codes across the complete source, independent of search/filter controls. It accepts nonnegative numeric values, including a decimal comma, retains zero and reports blank, missing, negative or nonfinite values as unknown. It does not persist a new total or modify any source row.

- For a fully known lecture-only selection, the summary displays the source total as estimated credits.
- For a component selection whose combined course total remains unverified by the existing validator, the value explicitly says “tín chỉ theo lớp” and the visible note explains that it sums individual source rows, with the LT/TH course total unverified. For example, source LT=3 and TH=1 produce a row sum of 4; this does not establish a verified 4-credit course.
- If only some values are known, the value says “tín chỉ đã biết” and discloses how many classes lack usable SOTC. If none are known, it says “Chưa rõ tín chỉ”. Manual Calendar classes have no inferred credits.
- Empty selection displays zero. Duplicate selected identifiers are never summed twice. Existing `creditEstimate`/shared `selectionValidation` keep their combined-course uncertainty and all eligibility rules.

## Validation and screenshots

The new API-backed Chromium flow exercises empty selection, actual workbook upload, incomplete/complete LT/TH groups, decimal credits, missing credits, filtering without total changes, utility keyboard focus/open/close, saving/reopening/reload, self-confirmation and the unconfirmed state of a new copy. Existing component-validation and grouped-confirmation/sidebar flows provide regression coverage. See [the implementation log](../IMPLEMENTATION_LOG.md) for executed results and verification limits.

Captures contain synthetic local test accounts and class data, not student records.

| Viewport    | Selected classes                                                   | Timetable                                                                  |
| ----------- | ------------------------------------------------------------------ | -------------------------------------------------------------------------- |
| 1440 x 1000 | [Desktop](screenshots/registration-refinement-desktop.png)         | Same two-column view                                                       |
| 1366 x 900  | [Laptop](screenshots/registration-refinement-laptop.png)           | Same two-column view                                                       |
| 820 x 1180  | [Tablet selection](screenshots/registration-refinement-tablet.png) | [Tablet preview](screenshots/registration-refinement-timetable-tablet.png) |
| 390 x 844   | [Mobile selection](screenshots/registration-refinement-mobile.png) | [Mobile preview](screenshots/registration-refinement-timetable-mobile.png) |

Baseline comparisons: [desktop](screenshots/registration-refinement-before-desktop.png), [laptop](screenshots/registration-refinement-before-laptop.png), [tablet](screenshots/registration-refinement-before-tablet.png).
