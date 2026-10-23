# Báo cáo kiểm tra chất lượng dữ liệu kế hoạch đào tạo UIT

## Tổng quan
- **Ngành:** 12.
- **Khối học kỳ:** 98, trong đó Hệ thống thông tin tách học kỳ chung và hai nhánh chuyên ngành.
- **Môn cụ thể:** 375 dòng độc lập + 29 dòng môn có mã trong phương án tốt nghiệp (có thể lặp giữa các chuyên ngành; không phải mã duy nhất).
- **Môn tính riêng:** 38.
- **Elective slots:** 60 (chưa tính slot lồng trong nhóm tốt nghiệp).
- **Nhóm chọn một:** 15.
- **Nhóm lựa chọn tốt nghiệp:** 13.
- **Vấn đề cần rà soát:** 26 (CRITICAL 0, REVIEW 17, INFO 9).
- **Trạng thái xuất:** `READY_WITH_WARNINGS`.

## Nguồn cập nhật và nguyên tắc dùng dữ liệu
- Mạng máy tính: dùng bảng người dùng gửi ngày 23/10/2026; giữ ENG01, ENG02, ENG03 và tổng toàn khóa **130 TC**. Bản mới khác trong file gốc không được tự gộp.
- Thiết kế vi mạch: dùng `Pasted markdown(9).md`; tổng toàn khóa **132 TC**. Không lấy danh sách 48 TC (HK7) và 30 TC (HK8) để bổ sung các môn không có trong bảng cập nhật.
- Các chương trình còn lại giữ nguyên theo `Kế hoạch đào tạo(3).txt`.
- Chưa đối chiếu với tài liệu đào tạo chính thức; `cohort: null` ở tất cả các chương trình.

## Thống kê từng ngành
| Ngành | Khối học kỳ | Môn có mã | Môn tính riêng | Tự chọn | Chọn 1 | Chọn tốt nghiệp |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| An toàn thông tin | 7 | 31 | 3 | 5 | 2 | 1 |
| Khoa học dữ liệu | 8 | 25 | 3 | 3 | 2 | 1 |
| Kỹ thuật phần mềm | 8 | 25 | 3 | 5 | 2 | 1 |
| Trí tuệ nhân tạo | 7 | 25 | 3 | 7 | 2 | 1 |
| Công nghệ thông tin | 8 | 27 | 3 | 3 | 2 | 1 |
| Kỹ thuật máy tính | 8 | 30 | 3 | 4 | 2 | 1 |
| Mạng máy tính và truyền thông dữ liệu | 8 | 32 | 3 | 6 | 0 | 1 |
| Truyền thông đa phương tiện | 8 | 23 | 3 | 10 | 3 | 1 |
| Thương mại điện tử | 8 | 45 | 3 | 0 | 0 | 1 |
| Hệ thống thông tin | 13 | 54 | 5 | 4 | 0 | 2 |
| Thiết kế vi mạch | 8 | 34 | 3 | 4 | 0 | 1 |
| Khoa học máy tính | 7 | 24 | 3 | 9 | 0 | 1 |

## Vấn đề
| ID | Ngành | Học kỳ | Dữ liệu gốc / vị trí | Vấn đề | Mức độ |
| --- | --- | --- | --- | --- | --- |
| DQ-001 | Kỹ thuật phần mềm | 8 | ['Khóa luận tốt nghiệp', 'Đồ án tốt nghiệp tại doanh nghiệp', 'Đồ án tốt nghiệp + môn chuyên đề tốt nghiệp'] | Một hoặc nhiều phương án tốt nghiệp chưa có đủ mã/tín chỉ thành phần hoặc mô tả nguồn mơ hồ. Không coi các phương án là học phần bắt buộc đồng thời. | REVIEW |
| DQ-002 | Kỹ thuật máy tính | 8 | ['Khóa luận tốt nghiệp (có thể thay thế bằng Đồ án tốt nghiệp tại doanh nghiệp hoặc nhóm môn học thay thế)', 'Đồ án tốt nghiệp tại doanh nghiệp (mã/TC chưa xác định  | Một hoặc nhiều phương án tốt nghiệp chưa có đủ mã/tín chỉ thành phần hoặc mô tả nguồn mơ hồ. Không coi các phương án là học phần bắt buộc đồng thời. | REVIEW |
| DQ-003 | Thương mại điện tử | 8 | ['Khóa luận tốt nghiệp', 'Đồ án tốt nghiệp', 'Đồ án tốt nghiệp tại doanh nghiệp'] | Một hoặc nhiều phương án tốt nghiệp chưa có đủ mã/tín chỉ thành phần hoặc mô tả nguồn mơ hồ. Không coi các phương án là học phần bắt buộc đồng thời. | REVIEW |
| DQ-004 | Hệ thống thông tin | 8 | ['Khóa luận tốt nghiệp (mã IS401 xuất hiện trong dòng mô tả chung, chưa xác thực phạm vi)', 'Nhóm môn học thay thế hoặc Đồ án tốt nghiệp + Chuyên đề tốt nghiệp (thiế | Một hoặc nhiều phương án tốt nghiệp chưa có đủ mã/tín chỉ thành phần hoặc mô tả nguồn mơ hồ. Không coi các phương án là học phần bắt buộc đồng thời. | REVIEW |
| DQ-005 | Hệ thống thông tin | 8 | ['Khóa luận tốt nghiệp (mã IS401 xuất hiện trong dòng mô tả chung, chưa xác thực phạm vi)', 'Nhóm môn học thay thế hoặc Đồ án tốt nghiệp + Chuyên đề tốt nghiệp (thiế | Một hoặc nhiều phương án tốt nghiệp chưa có đủ mã/tín chỉ thành phần hoặc mô tả nguồn mơ hồ. Không coi các phương án là học phần bắt buộc đồng thời. | REVIEW |
| DQ-006 | Thiết kế vi mạch | 8 | ['Khóa luận tốt nghiệp (có thể thay thế bằng Đồ án tốt nghiệp tại doanh nghiệp hoặc nhóm môn học thay thế)', 'Đồ án tốt nghiệp tại doanh nghiệp (mã/TC chưa xác định  | Một hoặc nhiều phương án tốt nghiệp chưa có đủ mã/tín chỉ thành phần hoặc mô tả nguồn mơ hồ. Không coi các phương án là học phần bắt buộc đồng thời. | REVIEW |
| DQ-007 | Khoa học máy tính | 7 | ['Khóa luận tốt nghiệp', 'Đồ án tốt nghiệp tại doanh nghiệp', 'Đồ án tốt nghiệp (CS553) + Môn chuyên đề'] | Một hoặc nhiều phương án tốt nghiệp chưa có đủ mã/tín chỉ thành phần hoặc mô tả nguồn mơ hồ. Không coi các phương án là học phần bắt buộc đồng thời. | REVIEW |
| DQ-008 | Khoa học dữ liệu | 5 | Tổng số tín chỉ | Không thể kiểm chứng tổng tín chỉ (tổng nguồn=None, số mục thiếu tín chỉ=2; tổng phần có thể tính=6). | INFO |
| DQ-009 | Khoa học dữ liệu | 6 | Tổng số tín chỉ | Không thể kiểm chứng tổng tín chỉ (tổng nguồn=None, số mục thiếu tín chỉ=2; tổng phần có thể tính=2). | INFO |
| DQ-010 | Khoa học dữ liệu | 7 | Tổng số tín chỉ | Không thể kiểm chứng tổng tín chỉ (tổng nguồn=None, số mục thiếu tín chỉ=1; tổng phần có thể tính=6). | INFO |
| DQ-011 | Kỹ thuật phần mềm | 2 | Tổng số tín chỉ HK2 19 | Tổng tính từ các mục đã mô hình hóa = 21 TC, tổng nguồn = 19 TC. Không tự thay đổi số liệu. | REVIEW |
| DQ-012 | Kỹ thuật máy tính | 8 | Tổng số tín chỉ HK 8: 10 | Không thể kiểm chứng tổng tín chỉ (tổng nguồn=10, số mục thiếu tín chỉ=1; tổng phần có thể tính=0). | INFO |
| DQ-013 | Mạng máy tính và truyền thông dữ liệu | 2 | Tổng số học kỳ 2: 19 TC; LT 17; TH 2 | Tổng LT từng dòng = 16 nhưng bảng ghi 17. | REVIEW |
| DQ-014 | Mạng máy tính và truyền thông dữ liệu | 2 | ENG02	Anh văn 2	4	3	0 | Dòng ENG02: TC=4, LT+TH=3. Giữ nguyên bảng nguồn. | REVIEW |
| DQ-015 | Mạng máy tính và truyền thông dữ liệu | 7 | Tổng số học kỳ 7: 14 TC; LT 10; TH 4 | Tổng LT từng dòng = 11 nhưng bảng ghi 10. | REVIEW |
| DQ-016 | Mạng máy tính và truyền thông dữ liệu | 7 | Học phần tự chọn 2	3	3	1 | Dòng Học phần tự chọn 2: TC=3, LT+TH=4. Giữ nguyên bảng nguồn. | REVIEW |
| DQ-017 | Thương mại điện tử | 7 | Học kỳ 7 — tổng 44.0 TC | Tổng học kỳ 44 TC cao bất thường. Cần xác minh danh mục tự chọn và các phương án; chưa đánh dấu tất cả là bắt buộc. | REVIEW |
| DQ-018 | Thương mại điện tử | 8 | Học kỳ 8 — tổng 26.0 TC | Không thể kiểm chứng tổng tín chỉ (tổng nguồn=26, số mục thiếu tín chỉ=1; tổng phần có thể tính=0). | INFO |
| DQ-019 | Thương mại điện tử | 8 | Học kỳ 8 — tổng 26.0 TC | Nguồn ghi 26 TC vì liệt kê đồng thời EC401(10), EC404(6), EC405(10); không được hiểu tất cả là bắt buộc. Phương án EC404 mới 6 TC và thiếu ghi chú 4 TC. | REVIEW |
| DQ-020 | Hệ thống thông tin | 8 | Tổng số tín chỉ HK8 / 10 | Không thể kiểm chứng tổng tín chỉ (tổng nguồn=10, số mục thiếu tín chỉ=1; tổng phần có thể tính=0). | INFO |
| DQ-021 | Hệ thống thông tin | 8 | Tổng số tín chỉ HK8 / 10 | Không thể kiểm chứng tổng tín chỉ (tổng nguồn=10, số mục thiếu tín chỉ=1; tổng phần có thể tính=0). | INFO |
| DQ-022 | Thiết kế vi mạch | 5 | SS004 Kỹ năng nghề nghiệp 2 TC; LT/TH để trống; Phòng TN 2; Ghi chú 0 | Bảng nguồn có cột Phòng TN=2, Ghi chú=0 ở dòng SS004; không chuyển ngầm thành LT=2, TH=0. | INFO |
| DQ-023 | Thiết kế vi mạch | 7 | CE502 Thực tập doanh nghiệp tự chọn 2 TC; Tổng 11 TC | CE502 được đánh dấu tự chọn nhưng tổng 11 TC có cộng CE502; cần xác nhận yêu cầu thực tế. | REVIEW |
| DQ-024 | Thiết kế vi mạch | 8 | **Tổng số tín chỉ HK 8: 10** | Không thể kiểm chứng tổng tín chỉ (tổng nguồn=10, số mục thiếu tín chỉ=1; tổng phần có thể tính=0). | INFO |
| DQ-025 | Mạng máy tính và truyền thông dữ liệu | — | Kế hoạch đào tạo(3).txt dòng 486–1013 (bản cũ) | Khối “bản cũ” trong tệp gốc chứa EC005/EC001/EC401 (môn của Thương mại điện tử), không phải MMTT; bỏ qua khối này và dùng bảng cập nhật riêng. | REVIEW |
| DQ-026 | Thiết kế vi mạch | — | Kế hoạch đào tạo(3).txt: HK7 48 TC, HK8 30 TC | Các bản gốc khác bảng Markdown mới; giữ riêng phiên bản, không tự trộn/hợp nhất hay đoán khóa tuyển sinh. | REVIEW |

## Hướng xác minh

1. Chốt **năm khóa / phiên bản chính thức** cho từng ngành và chuyên ngành từ thông báo trường/đơn vị đào tạo. Không tự ghép bảng cũ/mới.
2. Xác nhận nhóm môn được liệt kê trong HK7 Thương mại điện tử có phải danh sách **tự chọn**; làm rõ hình thức tốt nghiệp EC404 6 TC.
3. Xác nhận điều kiện chọn CE502 của Thiết kế vi mạch và danh mục các phương án tốt nghiệp thay thế CE505.
4. Với MMTT, kiểm tra ENG02 TC/LT/TH và tổng LT học kỳ 2, học kỳ 7; giữ nguyên cho tới khi được xác minh.
5. Với Khoa học dữ liệu, xin bảng các môn chuyên ngành và số TC HK5–7 trước khi coi kế hoạch hoàn chỉnh.
6. Xác nhận mã và tín chỉ ở các hình thức tốt nghiệp thiếu dữ liệu; không điền dữ liệu từ kiến thức chung.
7. Khi tích hợp MyUIT: chỉ dùng các dòng xác minh đủ làm **gợi ý học kỳ**. Chỉ sinh kế hoạch tự động ở mức `READY` cho ngành/khối học kỳ đã xác thực; `REVIEW` phải hiển thị cảnh báo.

## Trạng thái sử dụng
- JSON hợp lệ, phân biệt mã môn, elective slots, alternative groups và graduation choices.
- `READY_WITH_WARNINGS` chỉ có ý nghĩa **dữ liệu nháp để duyệt/trình bày** nếu không có lỗi CRITICAL; chưa đủ bằng chứng để tuyên bố chính xác hay được xác nhận bởi nhà trường.
- Nếu có vấn đề `CRITICAL`, trạng thái toàn bộ là `BLOCKED`; không dùng để tự tạo lộ trình cố định trước khi xử lý.

