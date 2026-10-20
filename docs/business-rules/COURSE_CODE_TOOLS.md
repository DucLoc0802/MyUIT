# Course code exchange and registration helper

## Scope and source of truth

The planner's compact **Mã lớp & Script ĐKHP** dialog works on the current imported-source selection, including an unsaved draft and an opened saved plan. Calendar-source event UUIDs are not exported as invented university class codes. A source workbook must be available. No new dependency, database model, endpoint or official registration integration is required for these tools.

`exportCodes` trims entries, removes empty/duplicate values while preserving order, and joins exact complete codes with commas and no additional spaces. Practice suffixes and track tokens remain intact. Exporting an invalid draft does not imply it can be confirmed; the existing backend LT/TH rules still govern attestation.

## Pasted code workflow

The input is data only. Accept comma and CR/LF separators, trim whitespace and deduplicate without executing JavaScript, changing case or doing substring/prefix matches. Look up exact codes in the currently loaded catalog. Bound input to 20,000 characters and 200 distinct entries; an applicable imported draft still has the existing 30-section limit.

**Áp dụng danh sách** first stages a review; it does not mutate the main selection. Report unknown codes and source rows needing schedule review. Show usable matched names, canonical LT/TH issues and the existing read-only backend preview's actual-term conflicts/unknown-hour status. Rows needing schedule review are excluded explicitly, rather than bypassing existing selection rules. If some codes were unknown/unavailable, state clearly that only the displayed usable subset can be applied. A failed server preview does not become a successful validation; retain input and expose the error.

A separate explicit action uses the reviewed codes or replaces the complete current nonempty selection, with the replacement count explained. Changes in the text invalidate prior reviews; request versions prevent delayed reads from restoring stale review data. Applying updates the selected codes, table, credit status, inline validation and dirty draft together. It does not silently add a missing lecture/practice, save a plan, insert calendar events or attest registration. Incomplete/mismatched drafts remain editable/saveable, and the server continues rejecting invalid confirmation. Editing an already registered plan creates an unsaved copy rather than rewriting its registered snapshot.

## Generated script contract

`registrationScript` returns inert JavaScript text. `monDangKy` is a safely JSON-serialized newline-delimited string from the deduplicated selection; it is not interpolated as executable template content. Read-only textareas and Clipboard API copying do not evaluate it. No `eval`, script element injection, university iframe, external endpoint, login/CAPTCHA bypass, form submission or third-party contact/link is added. Copy failure offers manual text selection instead of claiming success.

When a user independently runs the helper on an allowed compatible page, it:

1. Finds HTML tables/rows and requires a complete trimmed cell to equal the complete class code.
2. Deduplicates requested codes and DOM rows. Missing tables stop with a Vietnamese report. Missing codes are reported without guessing.
3. Requires exactly one matching row and exactly one checkbox. Ambiguous rows or checkbox counts are reported for manual review.
4. Leaves already checked inputs unchanged, skips disabled/aria-disabled inputs, and clicks only an unchecked usable checkbox. Checks the resulting state and reports rejection.
5. Returns/logs selected, already-checked, not-found and needs-review lists. It does not submit registration, confirm success with the university or explicitly perform network requests.

The attached request included written requirements but no separate original DOM-selector script or screenshots. The generic exact-cell approach has been verified against controlled synthetic DOM tables only. **Current UIT Portal compatibility has not been verified.** It may fail with changed markup, virtualized/paginated results, codes embedded in larger cells, multiple row checkboxes or asynchronous portal state. Only currently rendered rows are inspected. Host-page checkbox listeners can have their own behavior; this helper does not control the university site. The Vietnamese notice requires user review, acknowledges no successful-registration guarantee and says usage must follow the website's applicable rules.

Clipboard access requires browser support/permission and an appropriate origin. A manual-copy path remains. Native Windows clipboard line endings may become CRLF; code lists are a single comma-separated line, while script verification normalizes native newline conventions.

## Verification

Pure cases cover normalization, exact code matching, unknown/needs-review codes, input bounds, preserved suffixes/order, already-selected and disabled checkboxes, missing/duplicate rows, absent tables, rejected clicks, retries and malicious string serialization. Browser scenarios exercise real clipboard copy, both tabs, explicit draft replacement, source issues, saved-plan reopening, confirmation rejection and zero calendar writes. Generated text is executed only in an isolated synthetic test document; the MyUIT application never executes it. Actual run outcomes are recorded in the implementation log. No claim of portal, physical-device or arbitrary browser compatibility follows from these tests.
