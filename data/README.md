# myuit-curriculum-cleaned — tài liệu và bàn giao kỹ thuật

Dữ liệu trung gian đã làm sạch từ 12 file chương trình đào tạo UIT. **Chưa import vào MyUIT**; chờ review.

## Cấu trúc thư mục
```
curricula/<slug>.json     12 file, mỗi chương trình tự chứa đủ (nhóm, môn, yêu cầu, đường tốt nghiệp, issue)
shared/courses.json       catalog toàn cục (464 mã): tên quan sát, tín chỉ quan sát, xung đột
shared/knowledge-groups.json        chỉ mục phẳng các nhóm
shared/curriculum-requirements.json chỉ mục các requirement (đối tượng đầy đủ ở curricula/*.json)
shared/course-cross-reference.json  loại môn theo chương trình, cùng tên khác mã, mã cũ còn xuất hiện
review/data-quality-report.md       báo cáo tiếng Việt
review/unresolved-issues.json       issue cần người xác minh (sắp theo mức độ)
review/all-issues.json              toàn bộ issue (toàn cục + từng chương trình)
review/cross-program-conflicts.json xung đột tên/tín chỉ/loại môn giữa chương trình
review/source-traceability.json     đối soát nguồn→output theo file, bằng chứng của quy tắc/số tín chỉ khai báo
validation/validation-summary.json  kết quả kiểm định thực sự đã chạy
validation/curriculum-statistics.json
```
Đã đơn giản hóa so với bố cục đề xuất: `curriculum-requirements.json` và `knowledge-groups.json` chỉ là chỉ mục để tránh trùng dữ liệu; nguồn sự thật nằm trong `curricula/*.json`.

## Cách đọc `curricula/<slug>.json`
| Khóa | Ý nghĩa |
|---|---|
| `program` | Tên chương trình **provisional** (từ tên file; `name_corroboration` là môn "Giới thiệu ngành…" nếu có). `cohort`, `version`, `specialization` = null (nguồn không nêu). |
| `knowledge_groups` | Cây nhóm. `declared_credits` là số khai báo trong nguồn; `calculated` và `credit_check` là số tính riêng. `parent_inferred = true` nghĩa là quan hệ cha-con suy ra. `structural_kind`: `block` (có môn bắt buộc), `pool` (danh sách tự chọn), `pathway`, `special_separate`, `summary_listing`... |
| `course_memberships` | Một bản ghi cho mỗi mã môn trong chương trình. `course_type`: `compulsory`, `elective`, `free_elective`, `graduation_option`, `conditional` (khe A hoặc B), `unknown`. `classification_basis` cho biết nhãn là từ nguồn (`explicit_label`) hay suy ra. `occurrences[]` giữ mọi lần xuất hiện kèm dòng nguồn và `raw_text`. |
| `alternative_slots` | Khe "A hoặc B". Tín chỉ của khe tính **một lần**. |
| `requirements` | Quy tắc có cấu trúc (xem dưới). |
| `graduation_pathways` | `mode = choose_one_pathway`; mỗi pathway có `required_course_codes`, `choose_courses`, `conditions`, `source`, `verification_status`. |
| `equivalence_rules` | Quy đổi mã cũ→mới và quy tắc Anh văn (KHDL, CNTT). |
| `placeholders` | Dòng không phải môn (không mã, `MM***`, `*`). |
| `notes` | Mọi dòng văn bản tường thuật, kèm nhóm và số dòng. |
| `totals` | Tổng khai báo (chỉ TTDPT) và tổng suy diễn các khối; **không** phải tổng chính thức. |
| `validation` | Trạng thái, danh sách issue, đối soát dòng nguồn. |

### Quy ước giá trị
- Tín chỉ thiếu = `null` + `credit_status` (`ok`, `missing`, `partial_total_only`, `special_separate`, `placeholder_nonnumeric`). Không bao giờ dùng 0 thay cho thiếu. `0` chỉ khi nguồn ghi 0.
- `verification_status`: `source_supported` / `inferred_needs_review` / `needs_review` / `unresolved`.
- `resolution_status` của issue: `needs_human_verification` / `normalized_safe` / `informational`.
- Số dòng là 1-based và khớp file gốc.

### Loại requirement đang dùng
`minimum_credits` (kèm `semantics`: `declared_block_total`, `elective_minimum`, `free_elective_minimum`, `declared_program_total`), `choose_one_course`, `choose_n_courses`, `minimum_course_count`, `choose_one_pathway` (tốt nghiệp và chọn chuyên ngành ATTT), `required_course`, `special_requirement`, `unresolved_requirement`. Môn bắt buộc không có bản ghi `required_course` riêng: chính `course_type = compulsory` trong membership (cùng `classification_basis`) là quy tắc; chỉ ATTT có `required_course` có điều kiện (NT409).

## Bàn giao cho giai đoạn implement (gợi ý, không bắt buộc)
- **Định danh chương trình:** `curriculum_id` là slug tên ngành, provisional. Khi có khóa/phiên bản, thêm vào khóa tự nhiên (curriculum_id + cohort/version); đừng bịa giá trị.
- **Định danh môn:** `course_code` là khóa của `Course`; tên/tín chỉ theo chương trình nằm ở `CurriculumCourse`. Cùng mã có thể khác tên (IT012, NT120), khác LT/TH (INI01) hoặc khác loại môn giữa chương trình; điều này hợp lệ.
- **Nhóm:** `CurriculumGroup` với `parent_group_id`; khóa là `(curriculum_id, group_id)`. Không giả định các ngành có chung nhóm.
- **Yêu cầu:** nên import `requirements` và `graduation_pathways` nguyên cấu trúc; `eligible_set_status` = `closed_in_source` / `incomplete_listing` / `none_listed` / `open_list_per_faculty`.
- **Khe lựa chọn:** không cộng tín chỉ các tùy chọn; dùng `slot_credits`.
- **Đường tốt nghiệp:** chỉ một đường được tính; không cộng. Điều kiện `external_regulation_reference` là `computable: false`.
- **Không đếm trùng:** một môn có nhiều occurrence vẫn là một membership; môn ở `summary_listing` không cộng thêm. Một môn hoàn thành chỉ thỏa nhiều requirement khi quy tắc cho phép (ví dụ TTDPT quy định chuyên đề không tính vào chuyên ngành tự chọn).
- **An toàn khi import:** (1) bỏ qua requirement `unresolved`/`needs_review` trong tính toán tiến độ, (2) coi `inferred_from_structure` là provisional, (3) không dùng `totals.derived_sum_of_declared_top_level_blocks` như tổng chính thức, (4) không tự điền tín chỉ thiếu (MM225), (5) giữ `issue_ids` để hiển thị cảnh báo.
- **Tương lai thay đổi:** schema không mã cứng số học kỳ, số nhóm hay mô hình tốt nghiệp.

## Kiểm định
`validation/validation-summary.json` ghi lại các kiểm tra đã thực sự chạy (parse JSON, tham chiếu toàn vẹn, round-trip mã môn với nguồn, đối soát dòng, các ca kiểm thử KTPM/HTTT/TTDPT, không có trường học kỳ). Chạy lại bằng `python3 validate.py` (kèm trong `tools/`).
