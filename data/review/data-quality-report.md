# Báo cáo chất lượng dữ liệu — 12 chương trình đào tạo MyUIT

*Sinh tự động từ dữ liệu đã trích xuất. Mọi con số dưới đây đều có thể truy vết trong `curricula/*.json`, `review/source-traceability.json` và `validation/*.json`.*

## 1. Tổng quan 12 chương trình đào tạo

| Chỉ số | Giá trị |
|---|---|
| Số file nguồn đã xử lý | 12 / 12 |
| Số chương trình (provisional, theo tên file) | 12 |
| Số mã môn duy nhất (catalog toàn cục) | 464 |
| Tổng số course membership (mã môn × chương trình) | 840 |
| Tổng số occurrence (số lần xuất hiện, gồm lặp) | 866 |
| Số issue theo chương trình | 96 |
| Số issue toàn cục | 10 |
| Phân bố mức độ (CRITICAL/HIGH/MEDIUM/LOW) | 0 / 3 / 41 / 62 |
| Kiểm định tự động (validate.py) | 62/62 đạt |

**Đánh giá chung:** dữ liệu môn học (mã, tên, TC/LT/TH) được trích xuất đầy đủ và đối soát 100% theo dòng với nguồn. Không có issue CRITICAL. Có 3 issue HIGH cần người xác minh (HTTT khối CN, TTDPT 32 vs 28 TC, KTPM danh sách chuyên đề). Các quy tắc tốt nghiệp ở 6 file dạng bảng ĐC/CN/CSN chỉ được suy ra một phần (xem mục 6).

Không có file nào nêu khóa/phiên bản chương trình; `cohort` và `version` đều là `null`, `curriculum_id` là định danh provisional theo tên file.

## 2. Kết quả làm sạch

| Hạng mục | Kết quả |
|---|---|
| Unicode | Chuẩn hóa NFC; 6/12 file gốc không ở dạng NFC (KHDL, TTDPT, MMTTTDL, ATTT, KTPM, CNTT). Ngoài ra KHDL dùng “‒” (U+2012) thay “–” ở SS007/SS008: giữ nguyên tên theo chương trình. |
| Xuống dòng | Tất cả file CRLF → LF. Số dòng không đổi nên `line_start/line_end` khớp file gốc. |
| Mã môn | Không sửa mã nào; kiểm tra `code_in_raw_text` và round-trip mã nguồn ↔ output đều đạt. |
| Số | `4.0` → 4, `3.0` → 3, `0` giữ 0 (nguồn ghi 0), `Tính riêng` → `credit_status = special_separate` (không có số), `*` → placeholder không phải 0, trống → null. Ký hiệu `1(*)`, `1(1)*` → 1 kèm credit_notes và credit_raw. |
| Tên môn | Gộp khoảng trắng/xuống dòng; không đổi chữ hoa/thường hay dấu. Tên tiếng Anh (TTDPT) lưu riêng ở `course_name_en`, giữ nguyên lỗi chính tả. |
| Trùng lặp | Mỗi mã một membership/chương trình; các lần xuất hiện nằm trong `occurrences`. Bảng 3.5 của 6 file dạng bảng là `summary_listing`, không cộng tín chỉ lần hai. |
| Môn "A hoặc B" | PET01/IEL01, PET02/IEL02 → `alternative_slots` + `choose_one_course`, tín chỉ khe tính một lần. |
| Bảng quy đổi (KHDL, CNTT mục 6.6) | Lưu ở `equivalence_rules`, không tạo membership cho mã cũ. |

## 3. Thống kê theo chương trình

| Chương trình | Mã duy nhất | Dòng bảng | Bắt buộc | Lựa chọn khe (PET/IEL) | Tự chọn | Tự chọn tự do | Tùy chọn TN | Khác/unknown | Nhóm | Σ TC bắt buộc liệt kê | Σ khối khai báo (suy diễn) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Thương mại điện tử | 45 | 39 | 37 | 0 | 0 | 0 | 2 | 6 | 8 | 106 | 125 |
| Hệ thống thông tin | 56 | 51 | 48 | 0 | 0 | 1 | 2 | 5 | 8 | 145 | 102 |
| Kỹ thuật máy tính | 58 | 55 | 36 | 0 | 16 | 1 | 2 | 3 | 9 | 104 | 128 |
| Khoa học dữ liệu | 90 | 98 | 25 | 4 | 50 | 4 | 4 | 3 | 28 | 77 | 129 |
| Truyền thông đa phương tiện | 68 | 74 | 26 | 4 | 35 | 3 | 0 | 0 | 21 | 56 | 120 |
| Mạng máy tính và truyền thông dữ liệu | 74 | 73 | 30 | 4 | 15 | 13 | 9 | 3 | 17 | 92 | chưa xác định |
| An toàn thông tin | 65 | 64 | 31 | 4 | 20 | 1 | 6 | 3 | 18 | 94 | chưa xác định |
| Kỹ thuật phần mềm | 84 | 83 | 24 | 4 | 43 | 1 | 8 | 4 | 19 | 76 | chưa xác định |
| Công nghệ thông tin | 78 | 78 | 27 | 4 | 37 | 3 | 4 | 3 | 23 | 88 | 130 |
| Thiết kế vi mạch | 53 | 51 | 37 | 0 | 11 | 1 | 2 | 2 | 9 | 108 | 132 |
| Trí tuệ nhân tạo | 88 | 82 | 30 | 0 | 31 | 19 | 2 | 6 | 10 | 90 | 128 |
| Khoa học máy tính | 81 | 72 | 27 | 0 | 36 | 7 | 2 | 9 | 10 | 78 | 126 |

*Σ TC bắt buộc liệt kê* chỉ là tổng các môn bắt buộc đã liệt kê (không gồm tín chỉ khe PET/IEL), không phải tổng chương trình. *Σ khối khai báo* là tổng suy diễn của các khối cấp cao nhất đã khai báo; **không** phải tổng chính thức. Chỉ TTDPT khai báo trực tiếp 120 TC (khớp với tổng các khối). Với các chương trình còn lại: *Chưa thể xác định tổng tín chỉ đáng tin cậy từ dữ liệu hiện có.*

Yêu cầu khai báo từng khối được liệt kê đầy đủ trong `validation/curriculum-statistics.json` (`declared_group_requirements`).

## 4. Các vấn đề dữ liệu

Toàn bộ issue (đầy đủ trích dẫn nguồn) nằm trong `review/all-issues.json`; chưa giải quyết nằm trong `review/unresolved-issues.json`.

### 4.1 Issue toàn cục

| ID | Mức | Tiêu đề | Trạng thái | Mô tả |
|---|---|---|---|---|
| ISS-GLB-001 | MEDIUM | Không file nào có định danh khóa/phiên bản chương trình | needs_human_verification | Cả 12 file không nêu khóa tuyển sinh hoặc phiên bản CTĐT của chính chương trình (KHDL/CNTT chỉ nhắc "khóa 2023/2025 trở về trước" cho quy đổi). cohort/version = null; curriculum_id là provisional theo tên file. |
| ISS-GLB-002 | MEDIUM | Quy tắc GPA/tín chỉ cho GDTC, GDQP chưa có trong nguồn | needs_human_verification | ME001, PE231, PE232 ghi 0 TC hoặc "Tính riêng". Nguồn không nêu có tính vào khối hay GPA không. Giữ nguyên giá trị gốc; cần theo dõi hoàn thành riêng. |
| ISS-GLB-003 | LOW | Chuẩn hóa Unicode NFC và xuống dòng CRLF | normalized_safe | 6/12 file không ở dạng NFC (dấu tiếng Việt tách rời) và tất cả dùng CRLF. Đã chuẩn hóa NFC và LF; số dòng không đổi nên line_start/line_end vẫn khớp file gốc. |
| ISS-GLB-004 | LOW | Tên file có dấu gạch dưới thay khoảng trắng | normalized_safe | Tên file trên đĩa dùng "_" (ví dụ Mạng_máy__tính_...), khác tên hiển thị trong tài liệu. Lưu cả source_file và source_file_display_name. |
| ISS-GLB-005 | MEDIUM | Tín chỉ INI01 khác nhau giữa chương trình: theory_practice_split_conflict | needs_human_verification | INI01 được ghi 2/2/0 ở 7 chương trình, 2/0/2 ở TTDPT, và chỉ 2 TC (không LT/TH) trong đoạn văn của MMTTTDL, ATTT, KTPM. Tổng 2 TC nhất quán; chỉ khác LT/TH. Giữ theo từng chương trình. |
| ISS-GLB-006 | MEDIUM | Cùng mã môn nhưng tên khác nội dung giữa chương trình | needs_human_verification | IT012: Tổ chức và cấu trúc máy tính 2 \| Tổ chức và cấu trúc máy tính II; NT120: Nhập môn TTNT cho MMT&ATTT \| Nhập môn trí tuệ nhân tạo cho mạng máy tính và an toàn thông tin |
| ISS-GLB-007 | LOW | Khác biệt hoa/thường, khoảng trắng hoặc ký tự gạch ngang trong tên | normalized_safe | Mã: INI01, IT001, ME001, MM225, NT535, SE104, SS007, SS008. Ví dụ SS007/SS008 dùng “‒” (U+2012) ở KHDL và “–” (U+2013) ở các file còn lại. |
| ISS-GLB-008 | LOW | MM225 thiếu tín chỉ ở KTPM nhưng có 4/3/1 ở TTDPT | needs_human_verification | Không điền giá trị từ chương trình khác. Chỉ gợi ý để người duyệt đối chiếu. |
| ISS-GLB-009 | MEDIUM | Một số chương trình còn liệt kê mã cũ đã có trong bảng quy đổi của chương trình khác | needs_human_verification | IS211 (HTTT, TTNT); DS103 (TTNT); IE207 (CNTT); DS201 (TTNT); IS353 (HTTT); DS322 (KHDL). Ví dụ DS322 là mã mới ở KHDL nhưng là mã cũ trong bảng của CNTT. Chưa xác minh phạm vi áp dụng; không tự đổi mã. |
| ISS-GLB-010 | LOW | Cùng tên môn nhưng mã khác nhau | informational | Ví dụ "Học sâu": DS209 (CNTT) và DS337 (KHDL); "Lập trình theo cảm hứng": IE235 và IE312. Tên đồ án/khóa luận/thực tập khác mã theo ngành là bình thường. Không gộp. |

### 4.2 Issue HIGH và MEDIUM (chi tiết)

- **ISS-HTTT-002 [HIGH]** (Hệ_thống_thông_tin.txt) — Nhóm “Khối kiến thức chuyên ngành”: khai báo 15 TC nhưng tổng liệt kê 75 TC. Nguồn khai báo "Khối kiến thức chuyên ngành" yêu cầu 15 TC; các môn Bắt buộc trong khối cộng lại được 75 TC. Giữ nguyên giá trị khai báo (15), ghi riêng giá trị tính toán (75); khối này KHÔNG được dùng làm quy tắc hoàn thành đã xác minh. Nguồn: dòng 25: “CN — yêu cầu 15 TC”  
  *Môn:* DS312, IS201, IS207, IS208, IS210, IS211, IS216, IS217, IS252, IS336, IS344, IS345 · *Nhóm:* specialized · *Trạng thái:* needs_human_verification · *Chặn:* block_completion_calculation, program_total_credits  
  *Hành động:* Đối chiếu với văn bản chương trình đào tạo chính thức trước khi dùng khối này để tính tiến độ.
  *Nguyên nhân có thể (chưa chứng minh):* Số khai báo trong tiêu đề là số lỗi thời hoặc gõ sai; Danh sách trộn nhiều hướng/nhóm nhưng toàn bộ bị gắn nhãn "Bắt buộc"; Lỗi khi trích xuất cột "Loại"; Một phần tín chỉ nằm ở khối khác không có trong file
- **ISS-KTPM-005 [HIGH]** (Kỹ_thuật_phần_mềm.txt) — Đoạn văn nói chuyên đề tốt nghiệp có STT từ 2 đến 5 nhưng bảng có STT 2 đến 6. Đoạn mô tả: "STT từ 2 đến 5" (SE400, SE406, SE407, SE408). Bảng có thêm STT 6 = SE409 (Phát triển dự án Game). Giữ nguyên cả đoạn văn và toàn bộ bảng; không xóa SE409. Nguồn: dòng 117: “Sinh viên học môn Đồ án tốt nghiệp (6TC, bắt buộc) và tối thiểu 01 trong các môn học chuyên đề tốt nghiệp tron”; dòng 125: “6 SE409 Phát triển dự án Game 4 3 1”  
  *Môn:* SE400, SE406, SE407, SE408, SE409 · *Nhóm:* pathway_project_seminar · *Trạng thái:* needs_human_verification · *Chặn:* graduation_pathway_c_eligible_courses  
  *Hành động:* Xác nhận SE409 có được tính là chuyên đề tốt nghiệp không.
  *Nguyên nhân có thể (chưa chứng minh):* Bảng được bổ sung SE409 sau khi đoạn văn viết; Đoạn văn lỗi thời; SE409 cố ý bị loại khỏi danh sách chuyên đề
- **ISS-TTDPT-004 [HIGH]** (Truyền_thông_đa_phương_tiện.txt) — Yêu cầu chuyên ngành tự chọn: 32 TC ở mục 5.5 nhưng 28 TC ở mục 5.7. Mục 5.5 nói tích lũy tối thiểu 32 TC; mục 5.7 nói chuyên đề "không được tính trong 28 tín chỉ môn chuyên ngành tự chọn". Cộng các khối với 32 cho đúng 120 TC; với 28 chỉ 116. Nguồn: dòng 195: “Sinh viên có thể đăng ký học các môn (tự chọn) chuyên ngành từ danh sách các môn học chuyên ngành trong Bảng 1”; dòng 395: “Các môn chuyên đề là các môn chuyên ngành yêu cầu kiến thức tổng quan và chuyên sâu của 3 hướng ngành được quy”  
  *Môn:* — · *Nhóm:* specialization_elective · *Trạng thái:* needs_human_verification · *Chặn:* specialization_elective_calculation, program_total_credits  
  *Hành động:* Xác nhận số TC tối thiểu chuyên ngành tự chọn.
  *Nguyên nhân có thể (chưa chứng minh):* Con số 28 là phiên bản cũ; Con số 28 dành cho cách tính khác (chuyên đề tách riêng)
- **ISS-ATTT-002 [MEDIUM]** (An_toàn_thông_tin.txt) — Nhóm “Nhóm môn học tự chọn (tự chọn tự do)” yêu cầu 6 TC nhưng không liệt kê môn nào. Yêu cầu tối thiểu được giữ nguyên; tập môn đủ điều kiện chưa xác định trong nguồn. Nguồn: dòng 102: “Nhóm môn học tự chọn”  
  *Môn:* — · *Nhóm:* free_elective · *Trạng thái:* needs_human_verification · *Chặn:* eligible_course_list  
  *Hành động:* Bổ sung danh mục tự chọn tự do nếu có.
- **ISS-ATTT-005 [MEDIUM]** (An_toàn_thông_tin.txt) — Số tín chỉ chuyên đề tốt nghiệp suy ra từ "10 TC − NT508 (6 TC)". Nguồn nói nhóm chuyên đề tốt nghiệp là 10 TC gồm NT508 (6) + chuyên đề tự chọn; số 4 TC của phần chuyên đề là suy diễn số học, các môn gợi ý đều 4 TC.   
  *Môn:* NT508 · *Nhóm:* pathway_project_seminar · *Trạng thái:* needs_human_verification · *Chặn:* graduation_pathway_c_calculation  
  *Hành động:* Đối chiếu với tài liệu chương trình đào tạo chính thức của Trường rồi cập nhật.
- **ISS-ATTT-008 [MEDIUM]** (An_toàn_thông_tin.txt) — NT140 và NT101 tương đương theo khóa. Khóa 2022 trở về trước có thể học NT140 (tương đương NT101); khóa 2023 trở đi bắt buộc NT140. NT101 không có trong bảng của file này. Nguồn: dòng 67: “Lưu ý: Các khóa 2022 trở về trước có thể học NT140 – An toàn mạng (tương đương với NT101 – An toàn mạng máy tí”  
  *Môn:* NT140 · *Nhóm:* — · *Trạng thái:* needs_human_verification · *Chặn:* equivalence_by_cohort  
  *Hành động:* Đối chiếu với tài liệu chương trình đào tạo chính thức của Trường rồi cập nhật.
- **ISS-CNTT-002 [MEDIUM]** (Công_nghệ_thông_tin.txt) — Công thức ràng buộc X và Y bị thiếu trong nguồn. Văn bản nói "Hai giá trị X và Y phải thoả mãn công thức sau:" nhưng không có công thức. Số tối thiểu 6.4.2.2 và tự chọn tự do 6.4.2.3 vẫn được ghi theo nguồn (14 + 6 = 20). Không suy công thức. Nguồn: dòng 60: “Sinh viên phải chọn học các môn học chuyên ngành tự chọn (trong danh mục 6.4.2.2) để tích luỹ số tín chỉ là X.”  
  *Môn:* — · *Nhóm:* specialization · *Trạng thái:* needs_human_verification · *Chặn:* specialization_xy_relation  
  *Hành động:* Đối chiếu với tài liệu chương trình đào tạo chính thức của Trường rồi cập nhật.
- **ISS-HTTT-003 [MEDIUM]** (Hệ_thống_thông_tin.txt) — Nhóm “Tự chọn tự do” yêu cầu 7 TC nhưng danh sách chỉ có 2 TC. Danh sách liệt kê chỉ là ví dụ/gợi ý; yêu cầu tối thiểu được giữ riêng, không coi danh sách là toàn bộ tập môn hợp lệ. Nguồn: dòng 67: “Tự chọn tự do — yêu cầu 7 TC”  
  *Môn:* INI01 · *Nhóm:* free_elective · *Trạng thái:* needs_human_verification · *Chặn:* eligible_course_list  
  *Hành động:* Xác nhận tập môn tự chọn tự do hợp lệ (có thể gồm môn của chương trình khác).
- **ISS-HTTT-006 [MEDIUM]** (Hệ_thống_thông_tin.txt) — Bảng 3.5 "Khối kiến thức tốt nghiệp" không có loại môn / quy tắc chọn. Mục 3.5 liệt kê 7 môn (5 môn không xuất hiện ở khối khác: IS407, IS402, IS353, IS355, IS406) chỉ gồm mã, tên, TC. Nguồn không nói đây là chuyên đề, đồ án hay lựa chọn nào; đường tốt nghiệp "Đồ án + chuyên đề" không được nêu thành quy tắc. Nguồn: dòng 81: “3.5. Khối kiến thức tốt nghiệp”  
  *Môn:* IS353, IS355, IS402, IS406, IS407 · *Nhóm:* graduation_summary · *Trạng thái:* needs_human_verification · *Chặn:* graduation_pathway_c_calculation  
  *Hành động:* Xác nhận quy tắc tốt nghiệp từ tài liệu chương trình.
  *Nguyên nhân có thể (chưa chứng minh):* Bảng tổng hợp gồm đường Khóa luận, Đồ án doanh nghiệp và đường Đồ án + chuyên đề; Danh sách chuyên đề gợi ý
- **ISS-HTTT-007 [MEDIUM]** (Hệ_thống_thông_tin.txt) — Quan hệ lựa chọn giữa KLTN và Đồ án tốt nghiệp tại doanh nghiệp chỉ được suy ra. Hai khối cùng yêu cầu 10 TC, đều gán "Tự chọn"; nguồn không nêu rõ "chọn một". Được mô hình hóa là choose_one_pathway với verification_status = inferred_needs_review, KHÔNG cộng cả hai.   
  *Môn:* — · *Nhóm:* graduation_thesis, graduation_enterprise_project · *Trạng thái:* needs_human_verification · *Chặn:* graduation_pathway_selection  
  *Hành động:* Xác nhận quy chế tốt nghiệp.
- **ISS-HTTT-008 [MEDIUM]** (Hệ_thống_thông_tin.txt) — Khối CN trộn nhiều nhóm nội dung (CNTT y tế, dữ liệu, ERP, web) cùng nhãn Bắt buộc. Danh sách 22 môn gồm nhóm y tế (IS344–IS349, IS360–IS362, IS345, DS312), dữ liệu (IS217, IS211, IS252, IS403, IS405) và các môn khác. Quan sát cấu trúc, không kết luận nguyên nhân. Nguồn: dòng 25: “CN — yêu cầu 15 TC”  
  *Môn:* DS312, IS201, IS207, IS208, IS210, IS211, IS216, IS217, IS252, IS336, IS344, IS345 · *Nhóm:* specialized · *Trạng thái:* needs_human_verification · *Chặn:* none  
  *Hành động:* Đối chiếu với tài liệu chương trình đào tạo chính thức của Trường rồi cập nhật.
- **ISS-KHDL-003 [MEDIUM]** (Khoa_học_dữ_liệu.txt) — Công thức ràng buộc X và Y bị thiếu trong nguồn. Văn bản nói "Hai giá trị X và Y phải thoả mãn công thức sau:" nhưng không có công thức. Số tối thiểu 6.4.2.2 và tự chọn tự do 6.4.2.3 vẫn được ghi theo nguồn (24 + 6 = 30). Không suy công thức. Nguồn: dòng 78: “Sinh viên phải chọn học các môn học chuyên ngành tự chọn (trong danh mục 6.4.2.2) để tích luỹ số tín chỉ là X.”  
  *Môn:* — · *Nhóm:* specialization · *Trạng thái:* needs_human_verification · *Chặn:* specialization_xy_relation  
  *Hành động:* Đối chiếu với tài liệu chương trình đào tạo chính thức của Trường rồi cập nhật.
- **ISS-KHMT-002 [MEDIUM]** (Khoa_học_máy_tính.txt) — Nhóm “Khối kiến thức cơ sở ngành”: tổng khai báo chỉ khớp nếu các nhóm tự chọn con được tính vào. Khai báo Khối kiến thức cơ sở ngành TC; các môn Bắt buộc liệt kê chỉ có 33 TC; chênh lệch bằng đúng tổng yêu cầu tối thiểu của các nhóm "(nhóm n)" ngay sau đó (12 TC). Đây là giả thuyết khớp số học, nguồn không nói rõ các nhóm này nằm trong khối. Nguồn: dòng 58: “CSN — yêu cầu 45 TC”  
  *Môn:* — · *Nhóm:* foundation · *Trạng thái:* needs_human_verification · *Chặn:* block_completion_calculation  
  *Hành động:* Xác nhận cấu trúc cha-con.
  *Nguyên nhân có thể (chưa chứng minh):* Các nhóm (nhóm n) là thành phần của khối (parent_inferred = true)
- **ISS-KHMT-005 [MEDIUM]** (Khoa_học_máy_tính.txt) — Bảng 3.5 "Khối kiến thức tốt nghiệp" không có loại môn / quy tắc chọn. Mục 3.5 liệt kê 11 môn (9 môn không xuất hiện ở khối khác: CS405, CS406, CS409, CS410, CS412, CS419, CS420, CS431, CS553) chỉ gồm mã, tên, TC. Nguồn không nói đây là chuyên đề, đồ án hay lựa chọn nào; đường tốt nghiệp "Đồ án + chuyên đề" không được nêu thành quy tắc. Nguồn: dòng 110: “3.5. Khối kiến thức tốt nghiệp”  
  *Môn:* CS405, CS406, CS409, CS410, CS412, CS419, CS420, CS431, CS553 · *Nhóm:* graduation_summary · *Trạng thái:* needs_human_verification · *Chặn:* graduation_pathway_c_calculation  
  *Hành động:* Xác nhận quy tắc tốt nghiệp từ tài liệu chương trình.
  *Nguyên nhân có thể (chưa chứng minh):* Bảng tổng hợp gồm đường Khóa luận, Đồ án doanh nghiệp và đường Đồ án + chuyên đề; Danh sách chuyên đề gợi ý
- **ISS-KHMT-006 [MEDIUM]** (Khoa_học_máy_tính.txt) — Quan hệ lựa chọn giữa KLTN và Đồ án tốt nghiệp tại doanh nghiệp chỉ được suy ra. Hai khối cùng yêu cầu 10 TC, đều gán "Tự chọn"; nguồn không nêu rõ "chọn một". Được mô hình hóa là choose_one_pathway với verification_status = inferred_needs_review, KHÔNG cộng cả hai.   
  *Môn:* — · *Nhóm:* graduation_thesis, graduation_enterprise_project · *Trạng thái:* needs_human_verification · *Chặn:* graduation_pathway_selection  
  *Hành động:* Xác nhận quy chế tốt nghiệp.
- **ISS-KTMT-002 [MEDIUM]** (Kỹ_thuật_máy_tính.txt) — Nhóm “Khối kiến thức chuyên ngành”: tổng khai báo chỉ khớp nếu các nhóm tự chọn con được tính vào. Khai báo Khối kiến thức chuyên ngành TC; các môn Bắt buộc liệt kê chỉ có 4 TC; chênh lệch bằng đúng tổng yêu cầu tối thiểu của các nhóm "(nhóm n)" ngay sau đó (8 TC). Đây là giả thuyết khớp số học, nguồn không nói rõ các nhóm này nằm trong khối. Nguồn: dòng 26: “CN — yêu cầu 12 TC”  
  *Môn:* — · *Nhóm:* specialized · *Trạng thái:* needs_human_verification · *Chặn:* block_completion_calculation  
  *Hành động:* Xác nhận cấu trúc cha-con.
  *Nguyên nhân có thể (chưa chứng minh):* Các nhóm (nhóm n) là thành phần của khối (parent_inferred = true)
- **ISS-KTMT-003 [MEDIUM]** (Kỹ_thuật_máy_tính.txt) — Nhóm “Tự chọn tự do” yêu cầu 6 TC nhưng danh sách chỉ có 2 TC. Danh sách liệt kê chỉ là ví dụ/gợi ý; yêu cầu tối thiểu được giữ riêng, không coi danh sách là toàn bộ tập môn hợp lệ. Nguồn: dòng 55: “Tự chọn tự do — yêu cầu 6 TC”  
  *Môn:* INI01 · *Nhóm:* free_elective · *Trạng thái:* needs_human_verification · *Chặn:* eligible_course_list  
  *Hành động:* Xác nhận tập môn tự chọn tự do hợp lệ (có thể gồm môn của chương trình khác).
- **ISS-KTMT-006 [MEDIUM]** (Kỹ_thuật_máy_tính.txt) — Bảng 3.5 "Khối kiến thức tốt nghiệp" không có loại môn / quy tắc chọn. Mục 3.5 liệt kê 5 môn (3 môn không xuất hiện ở khối khác: CE508, CE510, CE511) chỉ gồm mã, tên, TC. Nguồn không nói đây là chuyên đề, đồ án hay lựa chọn nào; đường tốt nghiệp "Đồ án + chuyên đề" không được nêu thành quy tắc. Nguồn: dòng 89: “3.5. Khối kiến thức tốt nghiệp”  
  *Môn:* CE508, CE510, CE511 · *Nhóm:* graduation_summary · *Trạng thái:* needs_human_verification · *Chặn:* graduation_pathway_c_calculation  
  *Hành động:* Xác nhận quy tắc tốt nghiệp từ tài liệu chương trình.
  *Nguyên nhân có thể (chưa chứng minh):* Bảng tổng hợp gồm đường Khóa luận, Đồ án doanh nghiệp và đường Đồ án + chuyên đề; Danh sách chuyên đề gợi ý
- **ISS-KTMT-007 [MEDIUM]** (Kỹ_thuật_máy_tính.txt) — Quan hệ lựa chọn giữa KLTN và Đồ án tốt nghiệp tại doanh nghiệp chỉ được suy ra. Hai khối cùng yêu cầu 10 TC, đều gán "Tự chọn"; nguồn không nêu rõ "chọn một". Được mô hình hóa là choose_one_pathway với verification_status = inferred_needs_review, KHÔNG cộng cả hai.   
  *Môn:* — · *Nhóm:* graduation_thesis, graduation_enterprise_project · *Trạng thái:* needs_human_verification · *Chặn:* graduation_pathway_selection  
  *Hành động:* Xác nhận quy chế tốt nghiệp.
- **ISS-KTPM-002 [MEDIUM]** (Kỹ_thuật_phần_mềm.txt) — Môn không có phân loại trong nguồn (unknown). Các môn sau không có nhãn loại môn và nằm trong nhóm không cho phép suy luận an toàn.   
  *Môn:* SE503 · *Nhóm:* graduation_project_group · *Trạng thái:* needs_human_verification · *Chặn:* none  
  *Hành động:* Xác nhận với nguồn chính thức.
- **ISS-KTPM-003 [MEDIUM]** (Kỹ_thuật_phần_mềm.txt) — Thiếu tín chỉ: MM225. Dòng nguồn không có giá trị TC/LT/TH. Giữ null, credit_status = "missing"; không suy ra từ môn khác. Nguồn: dòng 92: “31 MM225 Thiết kế Đồ họa Game”  
  *Môn:* MM225 · *Nhóm:* — · *Trạng thái:* needs_human_verification · *Chặn:* credit_totals_involving_this_course  
  *Hành động:* Bổ sung tín chỉ từ nguồn chính thức.
- **ISS-KTPM-004 [MEDIUM]** (Kỹ_thuật_phần_mềm.txt) — Nhóm “Tự chọn tự do” yêu cầu 6 TC nhưng không liệt kê môn nào. Yêu cầu tối thiểu được giữ nguyên; tập môn đủ điều kiện chưa xác định trong nguồn. Nguồn: dòng 96: “2 * Tự chọn tự do 6 * *”  
  *Môn:* — · *Nhóm:* free_elective · *Trạng thái:* needs_human_verification · *Chặn:* eligible_course_list  
  *Hành động:* Bổ sung danh mục tự chọn tự do nếu có.
- **ISS-KTPM-006 [MEDIUM]** (Kỹ_thuật_phần_mềm.txt) — SE503 "Đồ án" (2 TC) trong "Nhóm các môn học đồ án" không có quy tắc. Nguồn không nói môn này bắt buộc hay tự chọn và không nằm trong các đường tốt nghiệp. Nguồn: dòng 105: “1 SE503 Đồ án 2 2 0”  
  *Môn:* SE503 · *Nhóm:* graduation_project_group · *Trạng thái:* needs_human_verification · *Chặn:* graduation_total_credits  
  *Hành động:* Đối chiếu với tài liệu chương trình đào tạo chính thức của Trường rồi cập nhật.
- **ISS-MMTTTDL-004 [MEDIUM]** (Mạng_máy__tính_và_truyền_thông_dữ_liệu.txt) — Số tín chỉ chuyên đề tốt nghiệp suy ra từ "10 TC − NT508 (6 TC)". Nguồn nói nhóm chuyên đề tốt nghiệp là 10 TC gồm NT508 (6) + chuyên đề tự chọn; số 4 TC của phần chuyên đề là suy diễn số học, các môn gợi ý đều 4 TC.   
  *Môn:* NT508 · *Nhóm:* pathway_project_seminar · *Trạng thái:* needs_human_verification · *Chặn:* graduation_pathway_c_calculation  
  *Hành động:* Đối chiếu với tài liệu chương trình đào tạo chính thức của Trường rồi cập nhật.
- **ISS-MMTTTDL-007 [MEDIUM]** (Mạng_máy__tính_và_truyền_thông_dữ_liệu.txt) — Yêu cầu chuyên ngành: "4 môn (12TC)" nhưng NT549 có 4 TC. Có 14 môn 3 TC và NT549 (4 TC). Nếu chọn NT549 thì 4 môn = 13 TC. Giữ cả hai ràng buộc (4 môn, 12 TC) ở dạng nguồn, không chọn một. Nguồn: dòng 67: “Sinh viên chọn 4 môn (12TC) trong các môn học sau”  
  *Môn:* NT549 · *Nhóm:* specialization · *Trạng thái:* needs_human_verification · *Chặn:* specialization_requirement_calculation  
  *Hành động:* Đối chiếu với tài liệu chương trình đào tạo chính thức của Trường rồi cập nhật.
- **ISS-TKVM-002 [MEDIUM]** (Thiết_kế_vi_mạch.txt) — Nhóm “Khối kiến thức chuyên ngành”: tổng khai báo chỉ khớp nếu các nhóm tự chọn con được tính vào. Khai báo Khối kiến thức chuyên ngành TC; các môn Bắt buộc liệt kê chỉ có 4 TC; chênh lệch bằng đúng tổng yêu cầu tối thiểu của các nhóm "(nhóm n)" ngay sau đó (8 TC). Đây là giả thuyết khớp số học, nguồn không nói rõ các nhóm này nằm trong khối. Nguồn: dòng 28: “CN — yêu cầu 12 TC”  
  *Môn:* — · *Nhóm:* specialized · *Trạng thái:* needs_human_verification · *Chặn:* block_completion_calculation  
  *Hành động:* Xác nhận cấu trúc cha-con.
  *Nguyên nhân có thể (chưa chứng minh):* Các nhóm (nhóm n) là thành phần của khối (parent_inferred = true)
- **ISS-TKVM-003 [MEDIUM]** (Thiết_kế_vi_mạch.txt) — Nhóm “Tự chọn tự do” yêu cầu 6 TC nhưng danh sách chỉ có 2 TC. Danh sách liệt kê chỉ là ví dụ/gợi ý; yêu cầu tối thiểu được giữ riêng, không coi danh sách là toàn bộ tập môn hợp lệ. Nguồn: dòng 56: “Tự chọn tự do — yêu cầu 6 TC”  
  *Môn:* INI01 · *Nhóm:* free_elective · *Trạng thái:* needs_human_verification · *Chặn:* eligible_course_list  
  *Hành động:* Xác nhận tập môn tự chọn tự do hợp lệ (có thể gồm môn của chương trình khác).
- **ISS-TKVM-006 [MEDIUM]** (Thiết_kế_vi_mạch.txt) — Bảng 3.5 "Khối kiến thức tốt nghiệp" không có loại môn / quy tắc chọn. Mục 3.5 liệt kê 4 môn (2 môn không xuất hiện ở khối khác: CE508, CE512) chỉ gồm mã, tên, TC. Nguồn không nói đây là chuyên đề, đồ án hay lựa chọn nào; đường tốt nghiệp "Đồ án + chuyên đề" không được nêu thành quy tắc. Nguồn: dòng 85: “3.5. Khối kiến thức tốt nghiệp”  
  *Môn:* CE508, CE512 · *Nhóm:* graduation_summary · *Trạng thái:* needs_human_verification · *Chặn:* graduation_pathway_c_calculation  
  *Hành động:* Xác nhận quy tắc tốt nghiệp từ tài liệu chương trình.
  *Nguyên nhân có thể (chưa chứng minh):* Bảng tổng hợp gồm đường Khóa luận, Đồ án doanh nghiệp và đường Đồ án + chuyên đề; Danh sách chuyên đề gợi ý
- **ISS-TKVM-007 [MEDIUM]** (Thiết_kế_vi_mạch.txt) — Quan hệ lựa chọn giữa KLTN và Đồ án tốt nghiệp tại doanh nghiệp chỉ được suy ra. Hai khối cùng yêu cầu 10 TC, đều gán "Tự chọn"; nguồn không nêu rõ "chọn một". Được mô hình hóa là choose_one_pathway với verification_status = inferred_needs_review, KHÔNG cộng cả hai.   
  *Môn:* — · *Nhóm:* graduation_thesis, graduation_enterprise_project · *Trạng thái:* needs_human_verification · *Chặn:* graduation_pathway_selection  
  *Hành động:* Xác nhận quy chế tốt nghiệp.
- **ISS-TMDT-002 [MEDIUM]** (Thương_mại_điện_tử.txt) — Nhóm “Tự chọn tự do” yêu cầu 9 TC nhưng không liệt kê môn nào. Yêu cầu tối thiểu được giữ nguyên; tập môn đủ điều kiện chưa xác định trong nguồn. Nguồn: dòng 56: “Tự chọn tự do — yêu cầu 9 TC”  
  *Môn:* — · *Nhóm:* free_elective · *Trạng thái:* needs_human_verification · *Chặn:* eligible_course_list  
  *Hành động:* Bổ sung danh mục tự chọn tự do nếu có.
- **ISS-TMDT-005 [MEDIUM]** (Thương_mại_điện_tử.txt) — Bảng 3.5 "Khối kiến thức tốt nghiệp" không có loại môn / quy tắc chọn. Mục 3.5 liệt kê 8 môn (6 môn không xuất hiện ở khối khác: EC331, IS403, EC402, EC403, IS355, EC404) chỉ gồm mã, tên, TC. Nguồn không nói đây là chuyên đề, đồ án hay lựa chọn nào; đường tốt nghiệp "Đồ án + chuyên đề" không được nêu thành quy tắc. Nguồn: dòng 69: “3.5. Khối kiến thức tốt nghiệp”  
  *Môn:* EC331, EC402, EC403, EC404, IS355, IS403 · *Nhóm:* graduation_summary · *Trạng thái:* needs_human_verification · *Chặn:* graduation_pathway_c_calculation  
  *Hành động:* Xác nhận quy tắc tốt nghiệp từ tài liệu chương trình.
  *Nguyên nhân có thể (chưa chứng minh):* Bảng tổng hợp gồm đường Khóa luận, Đồ án doanh nghiệp và đường Đồ án + chuyên đề; Danh sách chuyên đề gợi ý
- **ISS-TMDT-006 [MEDIUM]** (Thương_mại_điện_tử.txt) — Quan hệ lựa chọn giữa KLTN và Đồ án tốt nghiệp tại doanh nghiệp chỉ được suy ra. Hai khối cùng yêu cầu 10 TC, đều gán "Tự chọn"; nguồn không nêu rõ "chọn một". Được mô hình hóa là choose_one_pathway với verification_status = inferred_needs_review, KHÔNG cộng cả hai.   
  *Môn:* — · *Nhóm:* graduation_thesis, graduation_enterprise_project · *Trạng thái:* needs_human_verification · *Chặn:* graduation_pathway_selection  
  *Hành động:* Xác nhận quy chế tốt nghiệp.
- **ISS-TTDPT-001 [MEDIUM]** (Truyền_thông_đa_phương_tiện.txt) — TC khác LT + TH: MM222. Dòng MM222 có TC=4, LT=3, TH=0 nên TC ≠ LT+TH. Giữ nguyên cả ba giá trị gốc, không tự sửa. Nguồn: dòng 230: “38 MM222 An ninh thông tin trong truyền thông đa phương tiện”  
  *Môn:* MM222 · *Nhóm:* — · *Trạng thái:* needs_human_verification · *Chặn:* credit_lt_th_split_only  
  *Hành động:* Đối chiếu với đề cương chính thức.
  *Nguyên nhân có thể (chưa chứng minh):* Lỗi nhập liệu ở LT/TH hoặc TC; Môn có quy ước tín chỉ đặc biệt (ví dụ giờ tự học)
- **ISS-TTDPT-002 [MEDIUM]** (Truyền_thông_đa_phương_tiện.txt) — Dòng "Tổng số tín chỉ" không khớp khai báo khối. Tổng khai báo trong bảng khác số khai báo ở tiêu đề. Nguồn: dòng 394: “Tổng số tín chỉ 120”  
  *Môn:* — · *Nhóm:* graduation · *Trạng thái:* needs_human_verification · *Chặn:* none  
  *Hành động:* Đối chiếu với tài liệu chương trình đào tạo chính thức của Trường rồi cập nhật.
- **ISS-TTDPT-005 [MEDIUM]** (Truyền_thông_đa_phương_tiện.txt) — Môn chuyên đề (Bảng 16) cũng nằm trong danh sách chuyên ngành tự chọn (Bảng 13). 6 môn xuất hiện hai lần; nguồn nói môn đăng ký làm chuyên đề không tính vào chuyên ngành tự chọn. Một membership, hai occurrence; quy tắc không tính trùng được ghi thành special_requirement.   
  *Môn:* MM205, MM207, MM210, MM213, MM219, MM220 · *Nhóm:* specialization_elective, seminar_list · *Trạng thái:* needs_human_verification · *Chặn:* double_counting  
  *Hành động:* Đối chiếu với tài liệu chương trình đào tạo chính thức của Trường rồi cập nhật.
- **ISS-TTDPT-011 [MEDIUM]** (Truyền_thông_đa_phương_tiện.txt) — Hướng ngành chỉ là phân nhóm tổ chức. Nguồn không bắt buộc chọn một hướng; tối thiểu 32 TC áp dụng cho toàn danh sách.   
  *Môn:* — · *Nhóm:* specialization_elective · *Trạng thái:* informational · *Chặn:* none  
  *Hành động:* Không cần hành động.
- **ISS-TTNT-002 [MEDIUM]** (Trí_tuệ_nhân_tạo.txt) — Nhóm “Khối kiến thức cơ sở ngành”: tổng khai báo chỉ khớp nếu các nhóm tự chọn con được tính vào. Khai báo Khối kiến thức cơ sở ngành TC; các môn Bắt buộc liệt kê chỉ có 45 TC; chênh lệch bằng đúng tổng yêu cầu tối thiểu của các nhóm "(nhóm n)" ngay sau đó (12 TC). Đây là giả thuyết khớp số học, nguồn không nói rõ các nhóm này nằm trong khối. Nguồn: dòng 52: “CSN — yêu cầu 57 TC”  
  *Môn:* — · *Nhóm:* foundation · *Trạng thái:* needs_human_verification · *Chặn:* block_completion_calculation  
  *Hành động:* Xác nhận cấu trúc cha-con.
  *Nguyên nhân có thể (chưa chứng minh):* Các nhóm (nhóm n) là thành phần của khối (parent_inferred = true)
- **ISS-TTNT-005 [MEDIUM]** (Trí_tuệ_nhân_tạo.txt) — Bảng 3.5 "Khối kiến thức tốt nghiệp" không có loại môn / quy tắc chọn. Mục 3.5 liệt kê 8 môn (6 môn không xuất hiện ở khối khác: CS405, CS406, CS409, CS412, CS419, AI503) chỉ gồm mã, tên, TC. Nguồn không nói đây là chuyên đề, đồ án hay lựa chọn nào; đường tốt nghiệp "Đồ án + chuyên đề" không được nêu thành quy tắc. Nguồn: dòng 120: “3.5. Khối kiến thức tốt nghiệp”  
  *Môn:* AI503, CS405, CS406, CS409, CS412, CS419 · *Nhóm:* graduation_summary · *Trạng thái:* needs_human_verification · *Chặn:* graduation_pathway_c_calculation  
  *Hành động:* Xác nhận quy tắc tốt nghiệp từ tài liệu chương trình.
  *Nguyên nhân có thể (chưa chứng minh):* Bảng tổng hợp gồm đường Khóa luận, Đồ án doanh nghiệp và đường Đồ án + chuyên đề; Danh sách chuyên đề gợi ý
- **ISS-TTNT-006 [MEDIUM]** (Trí_tuệ_nhân_tạo.txt) — Quan hệ lựa chọn giữa KLTN và Đồ án tốt nghiệp tại doanh nghiệp chỉ được suy ra. Hai khối cùng yêu cầu 10 TC, đều gán "Tự chọn"; nguồn không nêu rõ "chọn một". Được mô hình hóa là choose_one_pathway với verification_status = inferred_needs_review, KHÔNG cộng cả hai.   
  *Môn:* — · *Nhóm:* graduation_thesis, graduation_enterprise_project · *Trạng thái:* needs_human_verification · *Chặn:* graduation_pathway_selection  
  *Hành động:* Xác nhận quy chế tốt nghiệp.

### 4.3 Issue LOW

| ID | File | Tiêu đề | Trạng thái |
|---|---|---|---|
| ISS-ATTT-001 | An_toàn_thông_tin.txt | Phân loại bắt buộc được suy ra từ cấu trúc nguồn | needs_human_verification |
| ISS-ATTT-003 | An_toàn_thông_tin.txt | Dòng chuyên đề tốt nghiệp không có mã môn (placeholder) | normalized_safe |
| ISS-ATTT-004 | An_toàn_thông_tin.txt | Tên khối "Đồ án thực tập tại doanh nghiệp" khác tên môn NT506 "Đồ án tốt nghiệp tại doanh nghiệp" | informational |
| ISS-ATTT-006 | An_toàn_thông_tin.txt | Nhóm tự chọn dùng chữ "Để để" (lỗi gõ) và tham chiếu mục không có trong file | informational |
| ISS-ATTT-007 | An_toàn_thông_tin.txt | Môn NT114, NT215 trong "Thực tập doanh nghiệp, đồ án" không có nhãn loại | needs_human_verification |
| ISS-ATTT-009 | An_toàn_thông_tin.txt | Nhóm tự chọn tham chiếu "mục 6.4.2" không có trong file | informational |
| ISS-CNTT-001 | Công_nghệ_thông_tin.txt | Phân loại bắt buộc được suy ra từ cấu trúc nguồn | needs_human_verification |
| ISS-CNTT-003 | Công_nghệ_thông_tin.txt | Bảng quy đổi mục 6.6 (7 dòng) lưu riêng, không tạo membership | normalized_safe |
| ISS-CNTT-004 | Công_nghệ_thông_tin.txt | Một số ánh xạ quy đổi có nội dung khác nhau về ngữ nghĩa | informational |
| ISS-HTTT-001 | Hệ_thống_thông_tin.txt | Môn không có phân loại trong nguồn (unknown) | needs_human_verification |
| ISS-HTTT-004 | Hệ_thống_thông_tin.txt | Bảng tổng hợp mục 3.5 lặp lại 2 môn đã có ở khối khác | normalized_safe |
| ISS-HTTT-005 | Hệ_thống_thông_tin.txt | Ký hiệu khối (ĐC/CN/CSN/TTTN/KLTN) được diễn giải theo ngữ cảnh | normalized_safe |
| ISS-KHDL-001 | Khoa_học_dữ_liệu.txt | Phân loại bắt buộc được suy ra từ cấu trúc nguồn | needs_human_verification |
| ISS-KHDL-002 | Khoa_học_dữ_liệu.txt | 8 mã môn xuất hiện nhiều lần trong cùng chương trình | normalized_safe |
| ISS-KHDL-004 | Khoa_học_dữ_liệu.txt | Bảng quy đổi mục 6.6 (7 dòng) lưu riêng, không tạo membership | normalized_safe |
| ISS-KHDL-005 | Khoa_học_dữ_liệu.txt | Dòng 8 của bảng quy đổi chứa quy tắc Anh văn dạng văn bản | normalized_safe |
| ISS-KHDL-006 | Khoa_học_dữ_liệu.txt | Môn xuất hiện ở nhiều nhóm tự chọn chuyên ngành | normalized_safe |
| ISS-KHMT-001 | Khoa_học_máy_tính.txt | Môn không có phân loại trong nguồn (unknown) | needs_human_verification |
| ISS-KHMT-003 | Khoa_học_máy_tính.txt | Bảng tổng hợp mục 3.5 lặp lại 2 môn đã có ở khối khác | normalized_safe |
| ISS-KHMT-004 | Khoa_học_máy_tính.txt | Ký hiệu khối (ĐC/CN/CSN/TTTN/KLTN) được diễn giải theo ngữ cảnh | normalized_safe |
| ISS-KHMT-007 | Khoa_học_máy_tính.txt | Nguồn không có khối thực tập tốt nghiệp bắt buộc (TTTN) | needs_human_verification |
| ISS-KHMT-008 | Khoa_học_máy_tính.txt | Quan hệ cha-con của nhóm "(nhóm n)" được suy ra | normalized_safe |
| ISS-KHMT-009 | Khoa_học_máy_tính.txt | Môn Trí tuệ nhân tạo/Máy học có loại khác nhau giữa các chương trình | informational |
| ISS-KTMT-001 | Kỹ_thuật_máy_tính.txt | Môn không có phân loại trong nguồn (unknown) | needs_human_verification |
| ISS-KTMT-004 | Kỹ_thuật_máy_tính.txt | Bảng tổng hợp mục 3.5 lặp lại 2 môn đã có ở khối khác | normalized_safe |
| ISS-KTMT-005 | Kỹ_thuật_máy_tính.txt | Ký hiệu khối (ĐC/CN/CSN/TTTN/KLTN) được diễn giải theo ngữ cảnh | normalized_safe |
| ISS-KTMT-008 | Kỹ_thuật_máy_tính.txt | Quan hệ cha-con của nhóm "(nhóm n)" được suy ra | normalized_safe |
| ISS-KTMT-009 | Kỹ_thuật_máy_tính.txt | Chỉ có "Chuyên ngành (nhóm 1)" | needs_human_verification |
| ISS-KTPM-001 | Kỹ_thuật_phần_mềm.txt | Phân loại bắt buộc được suy ra từ cấu trúc nguồn | needs_human_verification |
| ISS-KTPM-007 | Kỹ_thuật_phần_mềm.txt | Dòng "Tự chọn tự do" là placeholder (* * ) | normalized_safe |
| ISS-KTPM-008 | Kỹ_thuật_phần_mềm.txt | Danh sách tự chọn chuyên ngành/cơ sở ngành mở (“hoặc các môn do Khoa đề nghị”) | informational |
| ISS-KTPM-009 | Kỹ_thuật_phần_mềm.txt | Điều kiện KLTN/Đồ án doanh nghiệp tham chiếu quy chế của Trường | informational |
| ISS-MMTTTDL-001 | Mạng_máy__tính_và_truyền_thông_dữ_liệu.txt | Phân loại bắt buộc được suy ra từ cấu trúc nguồn | needs_human_verification |
| ISS-MMTTTDL-002 | Mạng_máy__tính_và_truyền_thông_dữ_liệu.txt | Dòng chuyên đề tốt nghiệp không có mã môn (placeholder) | normalized_safe |
| ISS-MMTTTDL-003 | Mạng_máy__tính_và_truyền_thông_dữ_liệu.txt | Tên khối "Đồ án thực tập tại doanh nghiệp" khác tên môn NT506 "Đồ án tốt nghiệp tại doanh nghiệp" | informational |
| ISS-MMTTTDL-005 | Mạng_máy__tính_và_truyền_thông_dữ_liệu.txt | Nhóm tự chọn dùng chữ "Để để" (lỗi gõ) và tham chiếu mục không có trong file | informational |
| ISS-MMTTTDL-006 | Mạng_máy__tính_và_truyền_thông_dữ_liệu.txt | Môn NT114, NT215 trong "Thực tập doanh nghiệp, đồ án" không có nhãn loại | needs_human_verification |
| ISS-TKVM-001 | Thiết_kế_vi_mạch.txt | Môn không có phân loại trong nguồn (unknown) | needs_human_verification |
| ISS-TKVM-004 | Thiết_kế_vi_mạch.txt | Bảng tổng hợp mục 3.5 lặp lại 2 môn đã có ở khối khác | normalized_safe |
| ISS-TKVM-005 | Thiết_kế_vi_mạch.txt | Ký hiệu khối (ĐC/CN/CSN/TTTN/KLTN) được diễn giải theo ngữ cảnh | normalized_safe |
| ISS-TKVM-008 | Thiết_kế_vi_mạch.txt | Quan hệ cha-con của nhóm "(nhóm n)" được suy ra | normalized_safe |
| ISS-TKVM-009 | Thiết_kế_vi_mạch.txt | Chỉ có "Chuyên ngành (nhóm 1)" | needs_human_verification |
| ISS-TMDT-001 | Thương_mại_điện_tử.txt | Môn không có phân loại trong nguồn (unknown) | needs_human_verification |
| ISS-TMDT-003 | Thương_mại_điện_tử.txt | Bảng tổng hợp mục 3.5 lặp lại 2 môn đã có ở khối khác | normalized_safe |
| ISS-TMDT-004 | Thương_mại_điện_tử.txt | Ký hiệu khối (ĐC/CN/CSN/TTTN/KLTN) được diễn giải theo ngữ cảnh | normalized_safe |
| ISS-TTDPT-003 | Truyền_thông_đa_phương_tiện.txt | 6 mã môn xuất hiện nhiều lần trong cùng chương trình | normalized_safe |
| ISS-TTDPT-006 | Truyền_thông_đa_phương_tiện.txt | Môn chuyên đề placeholder "MM***" (4 TC) không phải mã môn thật | normalized_safe |
| ISS-TTDPT-007 | Truyền_thông_đa_phương_tiện.txt | MM225 có ký hiệu TH bất thường "1(1)*" | normalized_safe |
| ISS-TTDPT-008 | Truyền_thông_đa_phương_tiện.txt | Dòng "Tổng số tín chỉ 120" nằm cuối Bảng 15 | informational |
| ISS-TTDPT-009 | Truyền_thông_đa_phương_tiện.txt | Tên nhóm đại cương khác nhau giữa đoạn mô tả và bảng; lỗi chính tả tiếng Anh | informational |
| ISS-TTDPT-010 | Truyền_thông_đa_phương_tiện.txt | Dòng Ngoại ngữ có cột phòng TN chứa văn bản mã môn | normalized_safe |
| ISS-TTNT-001 | Trí_tuệ_nhân_tạo.txt | Môn không có phân loại trong nguồn (unknown) | needs_human_verification |
| ISS-TTNT-003 | Trí_tuệ_nhân_tạo.txt | Bảng tổng hợp mục 3.5 lặp lại 2 môn đã có ở khối khác | normalized_safe |
| ISS-TTNT-004 | Trí_tuệ_nhân_tạo.txt | Ký hiệu khối (ĐC/CN/CSN/TTTN/KLTN) được diễn giải theo ngữ cảnh | normalized_safe |
| ISS-TTNT-007 | Trí_tuệ_nhân_tạo.txt | Nguồn không có khối thực tập tốt nghiệp bắt buộc (TTTN) | needs_human_verification |
| ISS-TTNT-008 | Trí_tuệ_nhân_tạo.txt | Quan hệ cha-con của nhóm "(nhóm n)" được suy ra | normalized_safe |
| ISS-TTNT-009 | Trí_tuệ_nhân_tạo.txt | Môn Trí tuệ nhân tạo/Máy học có loại khác nhau giữa các chương trình | informational |

## 5. Mâu thuẫn tín chỉ (khai báo so với tính toán)

| CT | Khối | Khai báo | Tính được | Chỉ môn bắt buộc trực tiếp | Kết luận |
|---|---|---|---|---|---|
| TMDT | Tự chọn tự do | 9 | 0 | 0 | no_courses_listed |
| HTTT | Khối kiến thức chuyên ngành | 15 | 75 | 75 | mismatch |
| HTTT | Tự chọn tự do | 7 | 2 |  | pool_insufficient |
| KTMT | Khối kiến thức chuyên ngành | 12 | 12 | 4 | match_only_if_inferred_children_included |
| KTMT | Tự chọn tự do | 6 | 2 |  | pool_insufficient |
| TTDPT | Hình thức: Chuyên đề (4 TC) + Đồ án tốt nghiệp (6 TC) | 10 | 6 |  | pathway_listed_sum_differs |
| MMTTTDL | Nhóm các môn học chuyên đề tốt nghiệp | 10 | 6 |  | pathway_listed_sum_differs |
| ATTT | Nhóm môn học tự chọn (tự chọn tự do) | 6 | 0 | 0 | no_courses_listed |
| ATTT | Nhóm các môn học chuyên đề tốt nghiệp | 10 | 6 |  | pathway_listed_sum_differs |
| KTPM | Tự chọn tự do | 6 | 0 | 0 | no_courses_listed |
| TKVM | Khối kiến thức chuyên ngành | 12 | 12 | 4 | match_only_if_inferred_children_included |
| TKVM | Tự chọn tự do | 6 | 2 |  | pool_insufficient |
| TTNT | Khối kiến thức cơ sở ngành | 57 | 57 | 45 | match_only_if_inferred_children_included |
| KHMT | Khối kiến thức cơ sở ngành | 45 | 45 | 33 | match_only_if_inferred_children_included |

Còn lại, 66 khối có tổng khai báo khớp hoàn toàn với tổng tín chỉ môn bắt buộc liệt kê. Giá trị khai báo luôn được giữ nguyên; giá trị tính toán nằm riêng.

- **HTTT / CN:** khai báo 15 TC, liệt kê 22 môn Bắt buộc = 75 TC. Giữ 15; không thay bằng 75. Khối này *không* được dùng làm quy tắc hoàn thành đã xác minh.
- **KTMT, TKVM / CN:** khai báo 12 TC, môn bắt buộc 4 TC; chênh 8 TC đúng bằng "Chuyên ngành (nhóm 1)" yêu cầu 8 TC → khớp chỉ khi nhóm đó thuộc CN (giả thuyết, chưa xác minh).
- **TTNT, KHMT / CSN:** TTNT 57 = 45 + 3×4; KHMT 45 = 33 + 3×4 (ba nhóm "Cơ sở ngành (nhóm 1–3)") → cùng giả thuyết.
- **TTDPT:** 32 TC (mục 5.5) so với 28 TC (mục 5.7); với 32 tổng các khối = 120 (khớp khai báo), với 28 chỉ 116.

## 6. Quy tắc học vụ đặc biệt

### 6.1 Môn lựa chọn tương đương

Mọi chương trình dùng PET/IEL (KHDL, TTDPT, MMTTTDL, ATTT, KTPM, CNTT) có hai `choose_one_course` (6 TC mỗi khe). Sáu chương trình còn lại liệt kê Anh văn 1–3 (ENG01–ENG03, 4 TC mỗi môn) như môn bắt buộc thường. Hai tập này **không** được gộp thành một.

### 6.2 Yêu cầu tự chọn và tự chọn tự do

| CT | Nhóm | Loại | Tối thiểu TC | Số môn đủ điều kiện liệt kê | Tập môn | Xác minh |
|---|---|---|---|---|---|---|
| TMDT | free_elective | free_elective_minimum | 9 | 0 | none_listed | source_supported |
| HTTT | free_elective | free_elective_minimum | 7 | 1 | incomplete_listing | source_supported |
| KTMT | free_elective | free_elective_minimum | 6 | 1 | incomplete_listing | source_supported |
| KTMT | specialized_elective_group_1 | elective_minimum | 8 | 16 | closed_in_source | source_supported |
| KHDL | specialization_elective | elective_minimum | 24 | 50 | open_list_per_faculty | source_supported |
| KHDL | free_elective | free_elective_minimum | 6 | 4 | open_list_per_faculty | source_supported |
| TTDPT | foundation_elective | elective_minimum | 4 | 2 | closed_in_source | source_supported |
| TTDPT | specialization_elective | elective_minimum | 32 | 30 | open_list_per_faculty | needs_review |
| TTDPT | free_elective | free_elective_minimum | 6 | 3 | closed_in_source | source_supported |
| MMTTTDL | specialization | elective_minimum | 12 | 15 | closed_in_source | source_supported |
| MMTTTDL | free_elective | free_elective_minimum | 6 | 12 | closed_in_source | source_supported |
| ATTT | spec_network_security | elective_minimum | 9 | 15 | closed_in_source | source_supported |
| ATTT | spec_quantum_security | elective_minimum | 9 | 5 | closed_in_source | source_supported |
| ATTT | free_elective | free_elective_minimum | 6 | 0 | none_listed | source_supported |
| KTPM | foundation_elective | elective_minimum | 8 | 12 | closed_in_source | source_supported |
| KTPM | specialization_elective | elective_minimum | 16 | 31 | closed_in_source | source_supported |
| KTPM | free_elective | free_elective_minimum | 6 | 0 | none_listed | source_supported |
| CNTT | specialization_elective | elective_minimum | 14 | 37 | open_list_per_faculty | source_supported |
| CNTT | free_elective | free_elective_minimum | 6 | 3 | open_list_per_faculty | source_supported |
| TKVM | free_elective | free_elective_minimum | 6 | 1 | incomplete_listing | source_supported |
| TKVM | specialized_elective_group_1 | elective_minimum | 8 | 11 | closed_in_source | source_supported |
| TTNT | free_elective | free_elective_minimum | 8 | 19 | closed_in_source | source_supported |
| TTNT | foundation_elective_group_1 | elective_minimum | 4 | 2 | closed_in_source | source_supported |
| TTNT | foundation_elective_group_2 | elective_minimum | 4 | 2 | closed_in_source | source_supported |
| TTNT | foundation_elective_group_3 | elective_minimum | 4 | 4 | closed_in_source | source_supported |
| KHMT | free_elective | free_elective_minimum | 10 | 7 | closed_in_source | source_supported |
| KHMT | foundation_elective_group_1 | elective_minimum | 4 | 2 | closed_in_source | source_supported |
| KHMT | foundation_elective_group_2 | elective_minimum | 4 | 3 | closed_in_source | source_supported |
| KHMT | foundation_elective_group_3 | elective_minimum | 4 | 2 | closed_in_source | source_supported |

Các "Hướng" (KTPM: phát triển phần mềm/game; TTDPT: ba hướng ngành) chỉ là phân nhóm tổ chức; không tạo yêu cầu tối thiểu riêng. ATTT là ngoại lệ có nguồn hỗ trợ: sinh viên *chọn một trong hai chuyên ngành* (An ninh mạng / An ninh lượng tử), mỗi bên tối thiểu 9 TC, NT409 bắt buộc nếu chọn lượng tử.

### 6.3 Đường tốt nghiệp

| CT | Đường tốt nghiệp (trạng thái xác minh) | Môn đi kèm bắt buộc |
|---|---|---|
| TMDT | thesis (inferred_needs_review) · enterprise_project (inferred_needs_review) · project_with_seminars_candidate (unresolved) | ['EC222'] |
| HTTT | thesis (inferred_needs_review) · enterprise_project (inferred_needs_review) · project_with_seminars_candidate (unresolved) | ['IS502'] |
| KTMT | thesis (inferred_needs_review) · enterprise_project (inferred_needs_review) · project_with_seminars_candidate (unresolved) | ['CE502'] |
| KHDL | thesis (source_supported) · project_and_seminar (source_supported) · enterprise_project (source_supported) | ['DS309'] |
| TTDPT | project_and_seminar (source_supported) · enterprise_project (source_supported) · thesis (source_supported) | ['MM302'] |
| MMTTTDL | thesis (source_supported) · enterprise_project (source_supported) · project_and_seminar (needs_review) | ['NT114', 'NT215'] |
| ATTT | thesis (source_supported) · enterprise_project (source_supported) · project_and_seminar (needs_review) | ['NT114', 'NT215'] |
| KTPM | thesis (source_supported) · enterprise_project (source_supported) · project_and_seminar (needs_review) | ['SE502']; ['SE503'] |
| CNTT | thesis (source_supported) · project_and_seminar (source_supported) · enterprise_project (source_supported) | ['IE309'] |
| TKVM | thesis (inferred_needs_review) · enterprise_project (inferred_needs_review) · project_with_seminars_candidate (unresolved) | ['CE502'] |
| TTNT | thesis (inferred_needs_review) · enterprise_project (inferred_needs_review) · project_with_seminars_candidate (unresolved) | — |
| KHMT | thesis (inferred_needs_review) · enterprise_project (inferred_needs_review) · project_with_seminars_candidate (unresolved) | — |

Các đường là phương án thay thế (`choose_one_pathway`), không cộng dồn. Với TMDT, HTTT, KTMT, TKVM, TTNT, KHMT quan hệ "chọn một" giữa KLTN và đồ án doanh nghiệp là *suy ra* (cả hai 10 TC, đều "Tự chọn"); đường "Đồ án + chuyên đề" chỉ là ứng viên chưa có quy tắc (`unresolved`). Điều kiện "đủ điều kiện theo quy chế của Trường" được giữ là tham chiếu ngoài (`computable: false`).

### 6.4 Môn đặc biệt

ME001, PE231, PE232 được giữ nguyên (0 TC hoặc "Tính riêng") và có một `special_requirement` mỗi chương trình; việc có tính vào khối/GPA hay không là *unresolved* (ISS-GLB-002).

## 7. Những mục cần xác minh thủ công (ưu tiên)

| Ưu tiên | ID | Mức | Nội dung | Cần xác nhận |
|---|---|---|---|---|
| 1 | ISS-HTTT-002 | HIGH | Nhóm “Khối kiến thức chuyên ngành”: khai báo 15 TC nhưng tổng liệt kê 75 TC | Đối chiếu với văn bản chương trình đào tạo chính thức trước khi dùng khối này để tính tiến độ. |
| 2 | ISS-KTPM-005 | HIGH | Đoạn văn nói chuyên đề tốt nghiệp có STT từ 2 đến 5 nhưng bảng có STT 2 đến 6 | Xác nhận SE409 có được tính là chuyên đề tốt nghiệp không. |
| 3 | ISS-TTDPT-004 | HIGH | Yêu cầu chuyên ngành tự chọn: 32 TC ở mục 5.5 nhưng 28 TC ở mục 5.7 | Xác nhận số TC tối thiểu chuyên ngành tự chọn. |
| 4 | ISS-ATTT-002 | MEDIUM | Nhóm “Nhóm môn học tự chọn (tự chọn tự do)” yêu cầu 6 TC nhưng không liệt kê môn nào | Bổ sung danh mục tự chọn tự do nếu có. |
| 5 | ISS-ATTT-005 | MEDIUM | Số tín chỉ chuyên đề tốt nghiệp suy ra từ "10 TC − NT508 (6 TC)" | Đối chiếu với tài liệu chương trình đào tạo chính thức của Trường rồi cập nhật. |
| 6 | ISS-ATTT-008 | MEDIUM | NT140 và NT101 tương đương theo khóa | Đối chiếu với tài liệu chương trình đào tạo chính thức của Trường rồi cập nhật. |
| 7 | ISS-CNTT-002 | MEDIUM | Công thức ràng buộc X và Y bị thiếu trong nguồn | Đối chiếu với tài liệu chương trình đào tạo chính thức của Trường rồi cập nhật. |
| 8 | ISS-GLB-001 | MEDIUM | Không file nào có định danh khóa/phiên bản chương trình | Bổ sung khóa/phiên bản khi import. |
| 9 | ISS-GLB-002 | MEDIUM | Quy tắc GPA/tín chỉ cho GDTC, GDQP chưa có trong nguồn | Xác nhận quy chế GPA. |
| 10 | ISS-GLB-005 | MEDIUM | Tín chỉ INI01 khác nhau giữa chương trình: theory_practice_split_conflict | Xác nhận cơ cấu LT/TH của INI01. |
| 11 | ISS-GLB-006 | MEDIUM | Cùng mã môn nhưng tên khác nội dung giữa chương trình | Chọn tên chuẩn khi import vào catalog toàn cục; giữ tên theo chương trình. |
| 12 | ISS-GLB-009 | MEDIUM | Một số chương trình còn liệt kê mã cũ đã có trong bảng quy đổi của chương trình khác | Xác minh theo khóa/phiên bản từng chương trình. |
| 13 | ISS-HTTT-003 | MEDIUM | Nhóm “Tự chọn tự do” yêu cầu 7 TC nhưng danh sách chỉ có 2 TC | Xác nhận tập môn tự chọn tự do hợp lệ (có thể gồm môn của chương trình khác). |
| 14 | ISS-HTTT-006 | MEDIUM | Bảng 3.5 "Khối kiến thức tốt nghiệp" không có loại môn / quy tắc chọn | Xác nhận quy tắc tốt nghiệp từ tài liệu chương trình. |
| 15 | ISS-HTTT-007 | MEDIUM | Quan hệ lựa chọn giữa KLTN và Đồ án tốt nghiệp tại doanh nghiệp chỉ được suy ra | Xác nhận quy chế tốt nghiệp. |
| 16 | ISS-HTTT-008 | MEDIUM | Khối CN trộn nhiều nhóm nội dung (CNTT y tế, dữ liệu, ERP, web) cùng nhãn Bắt buộc | Đối chiếu với tài liệu chương trình đào tạo chính thức của Trường rồi cập nhật. |
| 17 | ISS-KHDL-003 | MEDIUM | Công thức ràng buộc X và Y bị thiếu trong nguồn | Đối chiếu với tài liệu chương trình đào tạo chính thức của Trường rồi cập nhật. |
| 18 | ISS-KHMT-002 | MEDIUM | Nhóm “Khối kiến thức cơ sở ngành”: tổng khai báo chỉ khớp nếu các nhóm tự chọn con được tính vào | Xác nhận cấu trúc cha-con. |
| 19 | ISS-KHMT-005 | MEDIUM | Bảng 3.5 "Khối kiến thức tốt nghiệp" không có loại môn / quy tắc chọn | Xác nhận quy tắc tốt nghiệp từ tài liệu chương trình. |
| 20 | ISS-KHMT-006 | MEDIUM | Quan hệ lựa chọn giữa KLTN và Đồ án tốt nghiệp tại doanh nghiệp chỉ được suy ra | Xác nhận quy chế tốt nghiệp. |
| 21 | ISS-KTMT-002 | MEDIUM | Nhóm “Khối kiến thức chuyên ngành”: tổng khai báo chỉ khớp nếu các nhóm tự chọn con được tính vào | Xác nhận cấu trúc cha-con. |
| 22 | ISS-KTMT-003 | MEDIUM | Nhóm “Tự chọn tự do” yêu cầu 6 TC nhưng danh sách chỉ có 2 TC | Xác nhận tập môn tự chọn tự do hợp lệ (có thể gồm môn của chương trình khác). |
| 23 | ISS-KTMT-006 | MEDIUM | Bảng 3.5 "Khối kiến thức tốt nghiệp" không có loại môn / quy tắc chọn | Xác nhận quy tắc tốt nghiệp từ tài liệu chương trình. |
| 24 | ISS-KTMT-007 | MEDIUM | Quan hệ lựa chọn giữa KLTN và Đồ án tốt nghiệp tại doanh nghiệp chỉ được suy ra | Xác nhận quy chế tốt nghiệp. |
| 25 | ISS-KTPM-002 | MEDIUM | Môn không có phân loại trong nguồn (unknown) | Xác nhận với nguồn chính thức. |
| 26 | ISS-KTPM-003 | MEDIUM | Thiếu tín chỉ: MM225 | Bổ sung tín chỉ từ nguồn chính thức. |
| 27 | ISS-KTPM-004 | MEDIUM | Nhóm “Tự chọn tự do” yêu cầu 6 TC nhưng không liệt kê môn nào | Bổ sung danh mục tự chọn tự do nếu có. |
| 28 | ISS-KTPM-006 | MEDIUM | SE503 "Đồ án" (2 TC) trong "Nhóm các môn học đồ án" không có quy tắc | Đối chiếu với tài liệu chương trình đào tạo chính thức của Trường rồi cập nhật. |
| 29 | ISS-MMTTTDL-004 | MEDIUM | Số tín chỉ chuyên đề tốt nghiệp suy ra từ "10 TC − NT508 (6 TC)" | Đối chiếu với tài liệu chương trình đào tạo chính thức của Trường rồi cập nhật. |
| 30 | ISS-MMTTTDL-007 | MEDIUM | Yêu cầu chuyên ngành: "4 môn (12TC)" nhưng NT549 có 4 TC | Đối chiếu với tài liệu chương trình đào tạo chính thức của Trường rồi cập nhật. |
| 31 | ISS-TKVM-002 | MEDIUM | Nhóm “Khối kiến thức chuyên ngành”: tổng khai báo chỉ khớp nếu các nhóm tự chọn con được tính vào | Xác nhận cấu trúc cha-con. |
| 32 | ISS-TKVM-003 | MEDIUM | Nhóm “Tự chọn tự do” yêu cầu 6 TC nhưng danh sách chỉ có 2 TC | Xác nhận tập môn tự chọn tự do hợp lệ (có thể gồm môn của chương trình khác). |
| 33 | ISS-TKVM-006 | MEDIUM | Bảng 3.5 "Khối kiến thức tốt nghiệp" không có loại môn / quy tắc chọn | Xác nhận quy tắc tốt nghiệp từ tài liệu chương trình. |
| 34 | ISS-TKVM-007 | MEDIUM | Quan hệ lựa chọn giữa KLTN và Đồ án tốt nghiệp tại doanh nghiệp chỉ được suy ra | Xác nhận quy chế tốt nghiệp. |
| 35 | ISS-TMDT-002 | MEDIUM | Nhóm “Tự chọn tự do” yêu cầu 9 TC nhưng không liệt kê môn nào | Bổ sung danh mục tự chọn tự do nếu có. |
| 36 | ISS-TMDT-005 | MEDIUM | Bảng 3.5 "Khối kiến thức tốt nghiệp" không có loại môn / quy tắc chọn | Xác nhận quy tắc tốt nghiệp từ tài liệu chương trình. |
| 37 | ISS-TMDT-006 | MEDIUM | Quan hệ lựa chọn giữa KLTN và Đồ án tốt nghiệp tại doanh nghiệp chỉ được suy ra | Xác nhận quy chế tốt nghiệp. |
| 38 | ISS-TTDPT-001 | MEDIUM | TC khác LT + TH: MM222 | Đối chiếu với đề cương chính thức. |
| 39 | ISS-TTDPT-002 | MEDIUM | Dòng "Tổng số tín chỉ" không khớp khai báo khối | Đối chiếu với tài liệu chương trình đào tạo chính thức của Trường rồi cập nhật. |
| 40 | ISS-TTDPT-005 | MEDIUM | Môn chuyên đề (Bảng 16) cũng nằm trong danh sách chuyên ngành tự chọn (Bảng 13) | Đối chiếu với tài liệu chương trình đào tạo chính thức của Trường rồi cập nhật. |
| 41 | ISS-TTNT-002 | MEDIUM | Nhóm “Khối kiến thức cơ sở ngành”: tổng khai báo chỉ khớp nếu các nhóm tự chọn con được tính vào | Xác nhận cấu trúc cha-con. |
| 42 | ISS-TTNT-005 | MEDIUM | Bảng 3.5 "Khối kiến thức tốt nghiệp" không có loại môn / quy tắc chọn | Xác nhận quy tắc tốt nghiệp từ tài liệu chương trình. |
| 43 | ISS-TTNT-006 | MEDIUM | Quan hệ lựa chọn giữa KLTN và Đồ án tốt nghiệp tại doanh nghiệp chỉ được suy ra | Xác nhận quy chế tốt nghiệp. |

## 8. Đánh giá khả năng import vào MyUIT

**Sẵn sàng import:** catalog mã môn (`shared/courses.json`); membership có `credit_status = ok` trong các khối khớp số học (đại cương, cơ sở ngành, khối bắt buộc khác); cấu trúc nhóm có nguồn; khe PET/IEL; yêu cầu tối thiểu nhóm tự chọn có `source_supported`.

**Import được ở dạng provisional:** môn có `classification_basis = inferred_from_structure`; nhóm con có `parent_inferred = true`; đường tốt nghiệp suy ra; môn có `credit_status = partial_total_only`; tên/chương trình provisional theo tên file.

**Cần review thủ công trước khi dùng:** HTTT khối CN; TTDPT chuyên ngành 28/32; KTPM danh sách chuyên đề (SE409); KTMT/TKVM/TTNT/KHMT cấu trúc cha-con; KTPM MM225; MMTTTDL "4 môn (12 TC)"; công thức X/Y của KHDL và CNTT.

**Chưa sẵn sàng cho tính toán học vụ:** tổng tín chỉ chương trình (trừ TTDPT 120); hoàn thành khối HTTT/CN; chuyên ngành tự chọn của TTDPT; đường "Đồ án + chuyên đề" của 6 file dạng bảng và danh sách chuyên đề KTPM; tập môn tự chọn tự do của TMDT/HTTT/KTMT/TKVM/ATTT/KTPM (danh sách chỉ gợi ý hoặc không có); GPA của môn đặc biệt; quy đổi mã theo khóa; mọi logic theo khóa/phiên bản (chưa có dữ liệu).

Không có học kỳ, năm học hoặc lộ trình được tạo ra; không dùng nguồn ngoài; không import vào MyUIT.
