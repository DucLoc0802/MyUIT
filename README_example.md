# MyUIT

Thư mục `docs/` được giữ cục bộ và không còn được theo dõi trên GitHub. Các liên kết đến `docs/` trong README chỉ dùng được khi máy có bản tài liệu này.

**Giao diện sáng/tối:** vào **Cài đặt → Giao diện → Chế độ hiển thị**, chọn **Sáng**, **Tối** hoặc **Theo hệ thống**. Lựa chọn được lưu trên trình duyệt này, giữ khi tải lại và đăng xuất; mặc định theo giao diện thiết bị. Xem [theme Dark Navy và ảnh minh họa](docs/ui-ux/DARK_NAVY_THEME.md).

**Cập nhật v1 ngày 19/10/2026:** Trong **Kế hoạch học tập**, chọn **Thêm môn học** ở kỳ cần lập, tìm/chọn nhiều môn theo chương trình hoặc nhập thủ công. Có thể thêm năm học, tùy chỉnh tín chỉ LT/TH, thêm lần học lại/cải thiện và nhập điểm cuối môn thực tế hoặc dự kiến. Bấm **Lưu kế hoạch** trước khi chuyển trang. Môn GDTC/GDQP dùng qua/không qua và không góp GPA; kết quả hè nhập vào kỳ 2. Khi nhiều lần học cùng môn có tín chỉ mâu thuẫn, ứng dụng yêu cầu kiểm tra thay vì tự chọn tín chỉ. Bản ghi điểm thô cũ được giữ riêng, không tự chuyển hoặc tính vào kế hoạch mới.

Trong **Cài đặt**, công tắc chỉ điều khiển nhắc khi mở ứng dụng; chưa có push/email. **Xuất toàn bộ dữ liệu** tải bản sao JSON, còn mục tiêu và bảng điểm có CSV/Markdown. Bật ẩn định danh để bỏ email/định danh khỏi báo cáo; hãy đọc lại ghi chú tự viết trước khi chia sẻ. Bản sao toàn bộ vẫn chứa định danh để bảo toàn liên kết; chưa có khôi phục tự động hoặc ZIP. **Xóa toàn bộ dữ liệu cá nhân** cần nhập đúng cụm xác nhận và mật khẩu, giữ tài khoản đăng nhập và danh mục dùng chung. Không có dữ liệu người dùng thật nào bị xóa trong quá trình phát triển.

Quy tắc, giới hạn và hợp đồng mới: [kế hoạch học kỳ và quản lý dữ liệu](docs/business-rules/V1_SEMESTER_PLANNING_AND_DATA.md). Nhập danh mục JSON/CSV đã kiểm tra bằng `npm --workspace backend run catalog:ingest -- <tệp-nhập> <danh-mục-gốc.json> <tệp-kết-quả-mới.json>`; lệnh tạo tệp mới, không ghi đè danh mục đang dùng. Áp dụng migration bổ sung bằng `npm --workspace backend run db:migrate` trước khi chạy bản mới.

**Giao diện học kỳ đã tinh gọn:** mỗi lần học có một cột **Điểm**, kèm nhãn **Thực tế/Dự kiến**. Bấm nhãn hoặc **Sửa** để chọn loại điểm; đổi lựa chọn không tự chuyển hay xóa điểm còn lại. Điểm thực tế được ưu tiên, để trống không thành 0. Hồ sơ nền navy; kỳ 1 màu teal, kỳ 2 màu amber; bảng GPA rộng hơn và có tiến trình tích lũy theo kỳ. Khi có điểm cũ, dùng **Đối chiếu điểm cũ vào học kỳ**, chọn học kỳ, kiểm tra tín chỉ và tự xác nhận điểm 0–10. Bản gốc vẫn giữ nguyên; cùng một bản ghi không được tự thêm lần thứ hai. Thao tác xóa hồ sơ nằm trong **Chỉnh sửa hồ sơ** và vẫn yêu cầu xác nhận.

Ảnh giao diện hiện tại: [Kế hoạch học tập trên máy tính/laptop/tablet/điện thoại](docs/ui-ux/ACADEMIC_PLANNER_REFINEMENT.md). [Ảnh v1 trước khi tinh gọn và giao diện Cài đặt](docs/ui-ux/V1_WORKSPACE.md) được giữ để đối chiếu.

## 1. Giới thiệu dự án

MyUIT giúp sinh viên quản lý thời gian biểu, duy trì mục tiêu tự học và lưu dữ liệu học vụ để phân tích khi có nguồn quy định đã xác minh. Dự án đồng thời phục vụ thực hành phát triển sản phẩm và chuẩn bị hồ sơ thực tập Java Backend.

## 2. Mục tiêu của dự án

- Quản lý lịch cá nhân và lớp học trong cùng không gian.
- Ghi lại ngày học, nhật ký và chuỗi ngày học theo từng mục tiêu.
- Phân tích minh bạch, không tự đặt quy định hoặc số liệu học vụ UIT.
- Cung cấp frontend, backend NestJS tham chiếu và tài liệu để chủ dự án tự xây dựng backend Java.

Không cần mã sinh viên hoặc hồ sơ học vụ để dùng Lịch và Mục tiêu.

## 3. Các tính năng chính

| Tính năng                 | Đã triển khai                                                                                                                     |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Đăng nhập và đăng ký      | Tài khoản thật, mật khẩu băm, phiên cookie, đăng xuất, CSRF và giới hạn lượt thử                                                  |
| Lịch của tôi              | Tuần theo tiết là mặc định; thêm nhiều ngày trong đúng tuần, có Ngày/Tháng; giữ nguyên lịch lặp và giờ cũ đã lưu                  |
| Nhập thời khóa biểu UIT   | Đọc Excel TKB LT/TKB TH, cung cấp danh mục và lịch cho phương án; HT2 không tự gán giờ                                            |
| Kế hoạch đăng ký          | Tìm/chọn lớp, xem trước, lưu nháp; sao chép/dán mã lớp, tạo Script ĐKHP và tự xác nhận các lớp thực tế đã đăng ký                 |
| Mục tiêu học tập          | Tạo/sửa/xóa, trạng thái, tìm kiếm, chi tiết, lịch riêng theo tháng                                                                |
| Nhật ký và chuỗi ngày học | Điểm danh hiện tại/ngày trước, bỏ điểm danh giữ ghi chú, tự đánh giá tùy chọn 1–10                                                |
| Tra cứu môn học           | API đọc, tìm mã/tên, lọc theo chương trình; 74 mã môn được đối chiếu từ HTTT khóa 2024, mô tả/tiên quyết còn thiếu                |
| Kế hoạch học tập          | Hồ sơ có kiểm tra; bảng học kỳ, chọn nhiều môn, môn cá nhân, học lại; điểm cuối môn thực tế/dự kiến và mô phỏng ĐTBHK/ĐTBC/ĐTBCTL |
| Cài đặt                   | Công tắc nhắc trong ứng dụng, giảm chuyển động, xuất JSON/CSV/Markdown và xóa dữ liệu cá nhân có xác nhận/mật khẩu                |

## 4. Trạng thái phát triển

Đã tiếp tục triển khai backend và tích hợp frontend theo phê duyệt chạy liên tục Phase 2–6. Mặc định ứng dụng dùng API thật, dữ liệu được lưu vào PostgreSQL. Chế độ mẫu chỉ bật khi đặt `NEXT_PUBLIC_DATA_MODE=demo`, dữ liệu mẫu tách riêng và mất khi tải lại trang.

**Đã nhận tệp thời khóa biểu dự kiến ngày 18/10/2026:** bộ đọc hỗ trợ mẫu Excel có hai sheet `TKB LT`/`TKB TH`. Đã có danh sách môn HTTT khóa 2024 được đối chiếu. Mô phỏng điểm dùng quy tắc được chủ dự án cung cấp ngày 19/10/2026; chưa xác minh được PDF gốc và các sửa đổi quy chế UIT mới hơn. Các ngành/khóa khác vẫn có trạng thái thiếu dữ liệu; không xác nhận điều kiện học phần, tốt nghiệp hoặc đăng ký bởi trường.

Mở **Đăng ký học phần** trên thanh điều hướng hoặc từ Lịch của tôi. Bấm **Nhập tệp UIT**, chọn Excel và xác nhận quy ước. Sau khi đọc tệp, tìm theo mã môn/tên môn/mã lớp/giảng viên rồi chọn lớp trong các nhóm môn. Bảng **Thời khóa biểu học kỳ** cập nhật ngay bên cạnh, gồm Thứ 2–Thứ 7 và Tiết 1–10, thể hiện toàn bộ phương án mà không cần chọn tuần hay lưu trước. Bấm khối lớp để xem phòng, giảng viên, thời gian hiệu lực và từng ngày học. Lớp chung khung tiết được xếp cùng ô; chỉ các buổi thực sự trùng ngày/giờ mới bị báo xung đột. Lịch Chủ nhật hoặc giờ ngoài bảng và lớp chưa có lịch cố định có phần riêng. Trên tablet/điện thoại, chuyển giữa **Chọn lớp** và **Xem lịch**, vuốt ngang bảng để xem đủ cột; lựa chọn được giữ khi tìm kiếm, đổi tab hoặc tải lại trong cùng phiên trình duyệt.

Bảng học kỳ dùng tham chiếu 10 tiết mới: 07:30–08:15, 08:15–09:00, 09:00–09:45, 10:00–10:45, 10:45–11:30, 13:00–13:45, 13:45–14:30, 14:30–15:15, 15:30–16:15, 16:15–17:00. Số tiết quyết định vị trí khối lớp; giờ buổi học đã nhập vẫn được giữ và hiển thị trong chi tiết để kiểm tra xung đột. Lịch cá nhân tiếp tục dùng ngày/tuần và giờ thực tế.

Bộ nhập và buổi học đã lưu giữ quy ước giờ được xác nhận trước đó: mỗi tiết 45 phút, tiết 1–11 bắt đầu lần lượt 07:30, 08:15, 09:00, 09:55, 10:40, 13:00, 13:45, 14:30, 15:25, 16:10, 16:55. Các mốc này có chênh lệch với bảng tham chiếu hiển thị mới; xem giờ đã lưu ngay trong danh sách lớp hoặc khi mở buổi học trên lưới. `CACHTUAN=2` học cách tuần từ tuần chứa `NBD`; HT1 có lịch cố định, HT2 do giảng viên tự sắp xếp và chỉ được ghi nhận để theo dõi. Các dòng dùng tiết 12–14 hoặc thiếu cách tuần được đánh dấu cần kiểm tra. File hiện có 1.171 lớp: 1.019 lớp có lịch cố định, 97 HT2, 42 chưa có lịch cố định và 13 cần kiểm tra.

**Lưu phương án** chỉ lưu các lớp dự kiến, chưa ghi sự kiện vào lịch. Mở **Phương án đã lưu** để xem/sửa; sau khi đăng ký trên hệ thống trường, bấm **Xác nhận lớp đã đăng ký** và chọn đúng các lớp thực tế. Chỉ những lớp đó mới được thêm vào lịch cá nhân; HT2 vẫn không tự gán giờ. Có thể lưu bản nháp thiếu hoặc lệch nhóm LT/TH, nhưng giao diện và backend chặn xác nhận các nhóm này. Mỗi buổi đã thêm có thể sửa/xóa riêng. Bản Excel đã sửa được coi là tệp mới: cần đối chiếu lịch cũ trước khi thêm. MyUIT chưa tự đồng bộ thay đổi từ trường hoặc xác minh điều kiện học vụ/đăng ký chính thức. Chi tiết định dạng và giới hạn trong [quy tắc nhập thời khóa biểu](docs/business-rules/TIMETABLE_IMPORT_RULES.md).

Thẻ **LT màu navy**, **TH màu tím**, hiển thị đầy đủ tên môn xuống dòng, nhãn HT từ tệp, tiết học, phòng và giảng viên. Lưới vẫn là thứ Hai–thứ Bảy, tiết 1–10; HT2 và lịch ngoài lưới có phần riêng. Các lớp được nhóm theo mã cha chính xác: `IS207.R11` ghép với `IS207.R11.1`, không ghép với `IS207.R12.1` hoặc `IS207.R110.1`. Khi đổi LT làm bỏ TH cũ, ứng dụng yêu cầu xác nhận rồi để bạn tự chọn TH thay thế. Yêu cầu TH dựa trên các thành phần có trong danh mục nhập, chưa phải kiểm tra điều kiện học vụ chính thức.

Bốn ô tóm tắt hiển thị số lớp đã chọn, tổng tín chỉ, trạng thái lưu và trạng thái tự xác nhận. Tổng **tín chỉ theo lớp** cộng SOTC của các lớp đang chọn, không phụ thuộc bộ lọc; đây chưa phải tổng tín chỉ theo môn LT/TH đã xác minh. Nếu thiếu SOTC, ứng dụng chỉ hiển thị phần đã biết và số lớp còn thiếu, không coi dữ liệu trống là 0. Môn chỉ có LT dùng số liệu nhất quán trong tệp. Tín chỉ nguồn và quy tắc xác nhận không đổi; đây không phải tín chỉ tích lũy chính thức. Nhóm thiếu LT/TH có nhãn cảnh báo, nhóm đủ thành phần có nhãn riêng. Xem [giao diện và cách đọc tổng tín chỉ](docs/ui-ux/REGISTRATION_REFINEMENT.md).

Danh sách lớp hiển thị trực tiếp **mã lớp (số tín) · nhãn LT/TH**, từng lịch học với thứ/giờ/phòng, rồi tên giảng viên đầy đủ; không cần mở “Chi tiết lớp”. Số tín là giá trị của chính dòng lớp trong tệp, không phải tổng cộng LT/TH. Lớp có nhiều lịch giữ đủ từng khung giờ; lịch cách tuần có nhãn riêng và ngày cụ thể vẫn xem được trên thời khóa biểu. Thông tin còn thiếu được ghi rõ, không tự điền. Xem ảnh [desktop](docs/ui-ux/screenshots/section-rows-desktop.png) và [mobile](docs/ui-ux/screenshots/section-rows-mobile.png).

**Lịch của tôi** dùng một bảng thống nhất cho lớp UIT và hoạt động cá nhân. **Tuần** có T2–CN, **Ngày** dùng cùng bố cục cho ngày được chọn, **Tháng** giữ ô ngày và tiêu đề gọn. Không còn nút đổi sang “Lịch đầy đủ” hoặc danh sách “Hoạt động ngoài bảng tiết”. Lớp LT màu navy, TH màu tím; hoạt động cá nhân màu teal đậm, đều căn giữa và bấm để xem/sửa. Cột trái giữ Tiết 1–10 cùng giờ tham chiếu. Hoạt động giờ bất kỳ được đặt theo vùng tiết có giao giờ và luôn ghi giờ thực tế trên thẻ; các khoảng trước giờ học, nghỉ giữa buổi, giữa ngày và cuối chiều có hàng tích hợp khi cần. Không tự làm tròn giờ đã lưu. Sự kiện chồng lấn được xếp gọn trong khung chung, có nút mở toàn bộ khi đông. Bấm dấu **+** ở ô trống để thêm sự kiện đúng ngày, sửa tự do giờ gợi ý rồi lưu vào tài khoản. Dùng nút trước/sau, **Hôm nay**, **Ngày đang xem** và **Ngày/Tuần/Tháng** để điều hướng. Sửa riêng một buổi học không tự hủy xác nhận nhóm lớp. Xem [lịch thống nhất trên máy tính](docs/ui-ux/screenshots/unified-week-desktop.png) và [trên điện thoại](docs/ui-ux/screenshots/unified-week-mobile.png).

Trong planner, mở **Mã lớp & Script ĐKHP** để sao chép mã của lựa chọn hiện tại, kể cả bản nháp chưa lưu hoặc phương án đã mở. Danh sách xuất dùng dấu phẩy, không thêm khoảng trắng hay mã trùng. Dán mã cách nhau bằng dấu phẩy hoặc xuống dòng vào **Nhập danh sách mã lớp**, bấm **Áp dụng danh sách** để đối chiếu chính xác với tệp hiện tại và xem mã lạ, nhóm LT/TH, xung đột. Chỉ khi bấm nút dùng/thay lựa chọn ở bước tiếp theo, bản nháp mới thay đổi; không tự lưu, không tự xác nhận và không tự thêm LT/TH còn thiếu.

Tab **Script ĐKHP** tạo văn bản JavaScript với biến `monDangKy`. Script chỉ thử chọn checkbox của dòng có ô chứa đúng mã lớp, giữ nguyên checkbox đã chọn và báo lớp không tìm thấy hoặc cần kiểm tra. MyUIT chỉ sao chép văn bản, không chạy script hay truy cập website trường thay bạn. **Chưa xác minh tương thích với UIT Portal hiện tại; không bảo đảm đăng ký thành công.** Chỉ tự sử dụng khi hiểu nội dung và phù hợp quy định của website; luôn kiểm tra kết quả trước khi thực hiện bước đăng ký tiếp theo. Xem [quy tắc và giới hạn công cụ](docs/business-rules/COURSE_CODE_TOOLS.md).

Xem [audit và thiết kế lại planner](docs/ui-ux/REGISTRATION_PLANNER_REDESIGN.md), [trạng thái chi tiết](docs/product/FEATURE_STATUS.md) và [nhật ký cùng kết quả kiểm tra](docs/IMPLEMENTATION_LOG.md). Chưa triển khai hosting hoặc tuyên bố sẵn sàng production.

### Giao diện đã được rà soát

Điều hướng gồm **Tổng quan · Lịch của tôi · Đăng ký học phần · Tra cứu môn học · Kế hoạch học tập · Mục tiêu học tập · Cài đặt**. Máy tính dùng thanh bên; tablet và điện thoại dùng menu có hỗ trợ bàn phím. Tổng quan hiển thị **Kế hoạch hôm nay là gì?**, lời nhắn biên tập đổi theo ngày Việt Nam, toàn bộ lịch hôm nay và mục tiêu học tập; không còn thẻ học vụ.

Tự đánh giá tùy chọn 1–10 dùng ba nhóm màu đỏ, vàng và xanh lá; chọn lại mức đang chọn để bỏ đánh giá. Lịch riêng dùng xanh dương cho ngày đã điểm danh nhưng chưa đánh giá và giữ hôm nay chưa điểm danh ở trạng thái trung tính. Nút xanh lá **Đã học hôm nay** vẫn cho phép bỏ điểm danh mà giữ ghi chú.

Mục tiêu có lịch tháng riêng, ghi chú và điểm danh độc lập; streak và số ngày học ở chế độ tài khoản lấy từ backend. Lịch cá nhân đặt sự kiện đúng giờ, chia cột khi chồng lấn, mở chi tiết trước khi sửa và có thao tác riêng cho một lần diễn ra hoặc cả chuỗi. Biểu mẫu giữ nội dung khi lưu thất bại; lỗi tải lịch có nút thử lại. Thông báo kiểm tra biểu mẫu được viết bằng tiếng Việt.

Bạn có thể bấm **Hoàn thành mục tiêu** ngay trên thẻ hoặc trang chi tiết, kể cả trước hạn hay sau hạn. Chỉ khi bấm **Xác nhận hoàn thành**, ứng dụng mới ghi thời điểm hoàn thành thực tế, tắt nhắc học và khóa chỉnh sửa điểm danh/nhật ký. Hạn dự kiến, lịch sử điểm danh, ghi chú và tự đánh giá vẫn được giữ; thống kê được chốt theo ngày hoàn thành. Mục tiêu quá hạn không tự hoàn thành. **Mở lại mục tiêu** có xác nhận riêng, cho phép học tiếp và giữ nhắc học ở trạng thái tắt cho đến khi bạn chủ động bật lại. Các mục tiêu đã hoàn thành từ trước nhưng chưa có thời điểm được ghi nhận sẽ hiển thị rõ ngày còn thiếu.

Giao diện dùng xanh dương–trắng lấy cảm hứng từ UIT, với màu thương hiệu `#1048C8`, xanh đậm `#0E2B6A` và nền xanh nhạt `#EDF3FF`. Đây là bảng màu tham khảo của dự án, không phải bộ nhận diện chính thức đã được xác minh. MyUIT sử dụng logo UIT nguyên bản được lưu cục bộ, bao gồm favicon và trang đăng nhập/đăng ký; giữ tên sản phẩm MyUIT. Tiêu đề tab dùng dạng “Tên trang | MyUIT”. Ngày đã học vẫn xanh lá, ngày bỏ lỡ đỏ nhạt, ngày tương lai xám và thao tác xóa màu đỏ.

Xem luồng đã hoàn thành trên [máy tính](docs/ui-ux/screenshots/goal-completed-desktop.png) và [điện thoại](docs/ui-ux/screenshots/goal-completed-mobile.png).

Ảnh chụp từ tài khoản kiểm thử tổng hợp cục bộ, không phải dữ liệu học vụ UIT:

![Mục tiêu học tập trên máy tính](docs/ui-ux/screenshots/goals-desktop.png)

![Lịch theo giờ và các sự kiện chồng lấn](docs/ui-ux/screenshots/calendar-desktop.png)

Xem thêm [lịch mục tiêu trên điện thoại](docs/ui-ux/screenshots/goal-calendar-mobile.png), [nhật ký trên điện thoại](docs/ui-ux/screenshots/journal-mobile.png), [lịch ngày trên điện thoại](docs/ui-ux/screenshots/calendar-mobile.png), [workspace kế hoạch mới trên máy tính](docs/ui-ux/screenshots/planner-desktop.png) và [tab xem lịch trên điện thoại](docs/ui-ux/screenshots/planner-mobile.png).

Giao diện lịch hiện tại: [tuần trên máy tính](docs/ui-ux/screenshots/unified-week-desktop.png), [tuần trên laptop](docs/ui-ux/screenshots/unified-week-laptop.png), [tuần trên điện thoại](docs/ui-ux/screenshots/unified-week-mobile.png) và [tháng gọn](docs/ui-ux/screenshots/unified-month-desktop.png). Các ảnh dùng tài khoản và dữ liệu kiểm thử tổng hợp cục bộ. Những ảnh lịch đầy đủ cũ chỉ ghi nhận phiên bản trước.

[Báo cáo audit frontend](docs/ui-ux/FRONTEND_AUDIT.md) ghi rõ các vấn đề đã xử lý và giới hạn còn lại: chuỗi bị hủy toàn bộ chưa có màn hình tìm kiếm riêng, lịch đa múi giờ cần rà soát thêm, chưa kiểm tra thiết bị thật/Safari/Firefox hoặc chứng nhận đầy đủ khả năng truy cập.

### Nhận diện và phạm vi cập nhật ngày 19/10/2026

MyUIT là dự án cá nhân, không phải hệ thống chính thức của Trường Đại học Công nghệ Thông tin.

Logo [Logo UIT updated.svg](https://commons.wikimedia.org/wiki/File:Logo_UIT_updated.svg), ghi tác giả HannaUIT, được Commons công bố theo [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Giữ nguyên hình dáng và màu; favicon chỉ thêm khoảng đệm vuông, bản điều chỉnh cũng theo CC BY-SA 4.0. Xem [nguồn, điều kiện sử dụng và kế hoạch A–D](docs/BRANDING.md), cùng [hướng dẫn UIT](https://vi.uit.edu.vn/vi/page/huong-dan-su-dung-logo-truong-dai-hoc-cong-nghe-thong-tin). Cần rà soát quyền sử dụng nhãn hiệu/phiên bản do trường cung cấp trước khi phát hành công khai; không tuyên bố trường bảo trợ.

**Nhận diện và điều hướng** đã hoàn thành. `/courses` có tìm kiếm, bộ lọc, phân trang và chi tiết qua API đọc thật; không có chức năng đề cương hoặc quản lý tài liệu. `/academic` giữ nguyên điểm thô hiện có và bổ sung bảng học kỳ, môn cá nhân, điểm dự kiến cùng mô phỏng theo quy tắc được cung cấp. Migration mới chỉ thêm kho dữ liệu cá nhân, không chuyển đổi điểm cũ. Cách dùng và giới hạn nằm ở phần cập nhật v1 đầu trang.

Ảnh Phase A từ tài khoản kiểm thử cục bộ: [Tra cứu môn học trên máy tính](docs/ui-ux/screenshots/branding-courses-desktop.png), [menu thu gọn](docs/ui-ux/screenshots/branding-collapsed-desktop.png), [đăng nhập](docs/ui-ux/screenshots/branding-login-desktop.png), [trang môn học trên điện thoại](docs/ui-ux/screenshots/branding-courses-mobile.png), [menu di động](docs/ui-ux/screenshots/branding-navigation-mobile.png) và [đăng nhập di động](docs/ui-ux/screenshots/branding-login-mobile.png).

### Tra cứu môn học v1.0

**Tra cứu môn học:** đọc tóm tắt ngay trên từng thẻ, mở rộng bằng **Xem thêm** và thu lại tại chỗ. Tìm theo mã hoặc tên, có hỗ trợ chữ hoa/thường và tiếng Việt không dấu; không tìm theo mã lớp.

Mặc định hiển thị toàn bộ danh mục, kể cả khi đã lưu hồ sơ học vụ. Chỉ khi chọn chương trình/phiên bản, bộ lọc bắt buộc/tự chọn và nhóm kiến thức mới dùng dữ liệu đã đối chiếu; **Đặt lại bộ lọc** trở về tất cả môn. Từ khóa/bộ lọc giữ trong URL khi mở chi tiết rồi quay lại. Số kết quả và phân trang lấy từ dữ liệu thực tế.

Đã nhập đủ **401 tóm tắt do chủ dự án cung cấp** vào PostgreSQL, giữ nguyên nội dung và các môn đã có, nên danh mục hiện gồm **427 mã môn**. Có 5 khác biệt về tên được ghi trong [báo cáo nhập](docs/data-imports/course-summaries-import-first.json); tên đã có được giữ lại. Tín chỉ có thể chưa đầy đủ và được ghi **Chưa có thông tin tín chỉ**; không tự gán số 0 hoặc ước lượng. Dữ liệu chương trình sẽ được bổ sung dần: hiện vẫn chỉ có 74 môn đã đối chiếu thuộc HTTT khóa 2024, gồm phần chung và hai nhánh quản lý/y tế. Tóm tắt không chứng minh môn thuộc ngành hay khóa nào; điều kiện học phần chưa xác minh vẫn để trống.

Mỗi thẻ có dòng gạch chân **Tài liệu môn học** cùng trạng thái **Chưa có tài liệu**. Đây là thông tin chưa sẵn có, không phải liên kết tải hoặc nút mở tài liệu. Đọc danh mục không thêm môn vào kế hoạch, sửa điểm hay thay đổi đăng ký. Môn chưa có tín chỉ trong kế hoạch cá nhân tiếp tục dùng luồng nhập thủ công, tách khỏi dữ liệu chung.

Chủ dự án có thể chạy `npm --workspace backend run catalog:summaries -- data/sources/course-summaries-2026-10-20.txt ../.tools/summary-import-new.json --apply` để nhập lặp an toàn; đường dẫn báo cáo phải mới. Chạy `npm run db:generate` và `npm run db:migrate` khi cập nhật cấu trúc, rồi khởi động lại API sau khi nhập để nạp danh mục mới. Lệnh chuẩn bị dữ liệu và bổ sung chương trình đã đối chiếu được mô tả trong [hướng dẫn danh mục](docs/business-rules/COURSE_CATALOG.md). Không tự suy dữ liệu chung từ bảng điểm hoặc thời khóa biểu cá nhân.

Xem [thẻ môn học sáng trên máy tính](docs/ui-ux/screenshots/catalog-cards-light-1440-short.png), [tóm tắt mở rộng ở chế độ tối](docs/ui-ux/screenshots/catalog-cards-dark-1440-expanded.png) và [nội dung gạch đầu dòng trên điện thoại](docs/ui-ux/screenshots/catalog-cards-light-390-bullets.png). Các ảnh dùng tài khoản kiểm thử và dữ liệu tóm tắt đã nhập. Ảnh danh mục trống hoặc các dòng môn học gọn trước đây chỉ ghi nhận phiên bản lịch sử.

### Nhãn công nghệ và kiểm duyệt

Phần nhãn công nghệ đã được chuẩn bị: nhãn màu đặc nằm ngay dưới tên môn, hỗ trợ giao diện sáng/tối và tự xuống dòng. Nhãn chỉ có nghĩa là công nghệ được đề cập trong nội dung, không khẳng định công cụ bắt buộc. Môn không có nhãn vẫn hiển thị bình thường, không thêm thông báo trống.

Đã kích hoạt **68 quan hệ công nghệ trên 46 môn** theo phê duyệt của chủ dự án, sau khi đối chiếu mapping 401 môn với 123 quan hệ đề xuất. **55 quan hệ còn lại tiếp tục chờ**, gồm SQL Server của IS216, 41 quan hệ MEDIUM và 13 quan hệ NEEDS_REVIEW; hai trích đoạn FPGA chưa khớp nguồn vẫn chưa được công bố. IS216 hiện chỉ có nhãn Java; CS114 không bị gán Python hoặc công nghệ suy đoán. Xem [kế hoạch đã duyệt](backend/data/technology-review/review-v2/publication-plan.json), [báo cáo nhập](docs/data-imports/technology-approved-import.json) và [quy trình kiểm tra, duyệt, nhập lặp](docs/business-rules/COURSE_TECHNOLOGIES.md). Không có bộ lọc công nghệ hoặc thao tác bấm vào nhãn.

### Hồ sơ và chương trình học

Trong **Kế hoạch học tập**, chọn trường UIT, ngành từ danh sách có tìm kiếm, năm nhập học từ 2021 đến năm hiện tại và hệ **Chính quy**. Chuyên ngành chỉ hiện khi đã có dữ liệu phù hợp ngành/khóa. Với HTTT khóa 2024, có thể chưa chọn nhánh để dùng phần chung, hoặc chọn HTTT quản lý/HTTT y tế. Sau khi lưu hồ sơ, nút **Thêm môn học** trong từng kỳ dùng chương trình tương ứng; trang không còn hai bảng lớn liệt kê chương trình và điểm thô bên dưới.

Phiên bản chương trình được giải quyết theo đúng tổ hợp lựa chọn; “Chính quy” là hệ đào tạo, không phải phiên bản. Không có dữ liệu phù hợp thì báo rõ, không mượn chương trình khóa khác. Danh sách tham chiếu phân biệt bắt buộc, tự chọn và các lựa chọn theo lộ trình; xem môn không tạo điểm, đăng ký lớp hoặc sự kiện lịch.

Học kỳ hiện tại được giới hạn theo năm nhập học và ngày tại Việt Nam. Quy ước thời gian còn **ước tính** khi thiếu lịch UIT đầy đủ và được ghi rõ trong biểu mẫu. Ví dụ tháng 10/2026, sinh viên nhập học 2025 không chọn được Năm 3; kỳ sắp tới được ghi rõ và không được lưu như kỳ hiện tại. Học kỳ đang xem không tự trở thành học kỳ đã hoàn thành.

Hồ sơ cũ được giữ để đối chiếu, kể cả năm trước 2021. Khi lưu cấu trúc mới, bản gốc được lưu lại; điểm và danh tính học phần không bị chuyển hoặc ghi đè. Đổi chương trình khi có kết quả thô yêu cầu xác nhận; thay đổi đồng thời được kiểm tra bằng phiên bản hồ sơ. Kế hoạch học kỳ giữ riêng các lần học và mã chương trình nguồn, kể cả khi bạn đổi hồ sơ; không tự thay đổi đăng ký lớp hoặc lịch cá nhân.

Xem [nguồn, quy tắc hồ sơ và API](docs/business-rules/ACADEMIC_PROFILE_AND_CURRICULUM.md) và [giao diện hồ sơ/học kỳ hiện tại](docs/ui-ux/ACADEMIC_PLANNER_REFINEMENT.md). Những ảnh bảng chương trình trong các bản trước là tư liệu lịch sử. Dữ liệu chương trình lấy từ nguồn đã đối chiếu; tài khoản và điểm trong ảnh là dữ liệu kiểm thử, không phải kết quả học vụ UIT.

## 5. Công nghệ sử dụng

- Next.js 16, React 19, App Router, TypeScript strict, Tailwind CSS 4.
- Radix Dialog/Popover và Lucide Icons.
- NestJS 11, REST, Swagger/OpenAPI, DTO validation.
- PostgreSQL 17, Prisma 6, migration SQL và ràng buộc dữ liệu.
- npm workspaces, ESLint, Prettier, Node test runner, Playwright và cấu hình GitHub Actions.

Phiên bản chính NestJS 11/Prisma 6 được giữ có chủ đích để đảm bảo tương thích. Chưa có mã Java/Spring Boot; chủ dự án tự triển khai với tài liệu bàn giao.

## 6. Kiến trúc hệ thống

Trình duyệt gọi `/api/v1` qua Next.js chuyển tiếp tới NestJS. Backend kiểm tra phiên đăng nhập, CSRF, quyền sở hữu và quy tắc trước khi truy cập PostgreSQL. Frontend không truy cập trực tiếp cơ sở dữ liệu.

NestJS là ứng dụng nguyên khối chia module. Backend Java tương lai dùng một cơ sở dữ liệu phát triển riêng, tránh Prisma và Flyway cùng sửa một schema.

Xem [kiến trúc](docs/architecture/SYSTEM_ARCHITECTURE.md), [thiết kế dữ liệu](docs/architecture/DATABASE_DESIGN.md), [OpenAPI sinh từ mã](contracts/openapi.json) và [tài liệu bàn giao Java](docs/java-handoff/LEARNING_GOALS.md).

## 7. Hướng dẫn cài đặt và chạy dự án

Cần Node.js từ 22.13 (đã kiểm tra với Node 24 và npm 11), npm và Docker Desktop đang chạy. Tại thư mục gốc `MyUIT`, cài dependency cho cả hai phần:

```powershell
npm ci
npm run setup:local
docker compose -p myuit up -d postgres
npm run db:generate
npm run db:migrate
```

`setup:local` tạo `.env` ở gốc và `backend/.env` với mật khẩu phát triển ngẫu nhiên, không in mật khẩu và không ghi đè tệp đã có. Nếu đã cấu hình một phần, bổ sung theo `.env.example`. Không đưa `.env` vào Git.

Mở hai terminal. Dùng đường dẫn tuyệt đối dưới đây để tránh đứng nhầm thư mục `services` cũ:

```powershell
# Terminal 1 — Backend NestJS, tự biên dịch và khởi động lại khi sửa mã
cd C:\Users\Admin\Desktop\MyUIT\backend
npm start dev
```

```powershell
# Terminal 2 — Frontend Next.js
cd C:\Users\Admin\Desktop\MyUIT\frontend
npm run dev
```

Mở `http://localhost:3000`, đăng ký tài khoản của bạn. API chạy ở `http://localhost:3001/api/v1`; Swagger ở `http://localhost:3001/api/docs`. `WEB_ORIGIN` trong môi trường backend phải đúng nguồn trình duyệt, gồm giao thức, tên máy và cổng. Nếu dùng `127.0.0.1` hoặc cổng khác, đổi `WEB_ORIGIN` tương ứng.

Backend hỗ trợ đúng lệnh `npm start dev`; `npm run start:dev` và `npm run dev` trong `backend` cũng chạy cùng chế độ theo dõi mã nguồn. Khi có lỗi TypeScript, terminal hiển thị lỗi và chờ bạn sửa; chỉ khởi động lại API sau khi biên dịch thành công. Dừng bằng Ctrl+C.

Nếu đứng tại thư mục gốc `MyUIT`, dùng `npm run dev` cho frontend và `npm start dev` hoặc `npm run api:dev` cho backend ở hai terminal. Các lệnh không cần cài pnpm. Dependency dùng chung được npm quản lý tại workspace gốc qua `package-lock.json`; chỉ cần chạy `npm ci` một lần ở gốc.

Để chỉ xem dữ liệu mẫu, đặt `NEXT_PUBLIC_DATA_MODE=demo` trước khi chạy Next.js hoặc trong `frontend/.env.local`, rồi khởi động lại. Với bản dựng production, đổi biến NEXT_PUBLIC cần build lại. Không có dữ liệu mẫu trong tài khoản thật. Để chạy bản đã build, tại gốc dùng `npm run build`, sau đó `npm start` cho backend và `npm run web:start` cho frontend trong hai terminal. Môi trường production yêu cầu cấu hình HTTPS phù hợp, chưa được triển khai trong đợt này.

## 8. Cấu trúc thư mục

Frontend và backend được tách riêng trong cùng một workspace (monorepo):

| Thành phần       | Thư mục           | Điểm vào chính                                               |
| ---------------- | ----------------- | ------------------------------------------------------------ |
| Frontend Next.js | `frontend/`       | `src/app/`, `src/components/`, `package.json` riêng          |
| Backend NestJS   | `backend/`        | `src/main.ts`, các module trong `src/`, `package.json` riêng |
| Cơ sở dữ liệu    | `backend/prisma/` | Schema và migration PostgreSQL                               |

```text
frontend/src/app/       Các trang Next.js và giao diện tiếng Việt
frontend/src/components/ Luồng tài khoản/API và chế độ mẫu riêng
frontend/src/demo/      Dữ liệu tổng hợp chỉ dùng ở chế độ mẫu
frontend/e2e*/          Kiểm thử trình duyệt mẫu và tài khoản thật
backend/src/           Backend NestJS theo module
backend/prisma/        Schema và migration PostgreSQL
backend/scripts/       Khởi động API và theo dõi thay đổi khi phát triển
backend/test/          Kiểm thử logic và HTTP với PostgreSQL
package-lock.json      Phiên bản dependency do npm quản lý
contracts/openapi.json  Hợp đồng sinh từ API đã triển khai
docs/                   Kiến trúc, quy tắc, bàn giao và nhật ký
scripts/                Thiết lập môi trường và kịch bản hợp đồng dùng chung
.github/workflows/      Cấu hình kiểm tra CI
```

## 9. Kiểm thử

```powershell
npm run lint
npm run typecheck
npm test
npm run test:integration
npm run build
npm run api:export
npm run format:check
npm --workspace frontend exec -- playwright install chromium
npm run test:e2e
```

Kiểm thử tích hợp cần PostgreSQL đã migrate, tạo tài khoản riêng và dọn đúng dữ liệu kiểm thử đó. Không trỏ bộ kiểm thử vào cơ sở dữ liệu production. Kịch bản dùng chung cho NestJS và Java: `node scripts/contract-smoke.mjs`; có thể đổi `API_BASE_URL`. Kịch bản này để lại một tài khoản giả dùng kiểm thử và xóa mục tiêu nó tạo.

`npm run test:e2e` dùng giao diện mẫu ở cổng 3100. `npm run test:e2e:api` dùng giao diện API thật ở cổng 3200; cần API đang chạy với `WEB_ORIGIN=http://127.0.0.1:3200`. Chạy hai bộ lần lượt, không khởi động đồng thời hai Next dev server trong cùng checkout. Nếu sandbox Windows treo khi Playwright tự dừng server, chạy server đúng cổng/chế độ ở terminal riêng để bộ kiểm thử dùng lại và dừng bằng Ctrl+C sau đó. Có thể đặt `PLAYWRIGHT_BROWSERS_PATH` khi cài/chạy để lưu trình duyệt trong đường dẫn riêng.

Không chạy `typecheck`/`build` đồng thời với việc khởi động Next dev server vì chúng dùng chung tệp kiểu sinh tự động. Kết quả thực thi thực tế nằm trong nhật ký; cấu hình CI chưa đồng nghĩa đã chạy trên GitHub.

## 10. Định hướng phát triển

1. Nhận và xác minh tệp thời khóa biểu, chương trình đào tạo và quy định tính điểm.
2. Hoàn thiện bộ đọc định dạng thực tế, dữ liệu học phần và phép tính theo nguồn đã xác minh.
3. Chủ dự án tự xây dựng backend Spring Boot theo OpenAPI, tài liệu và kịch bản HTTP dùng chung.
4. Kiểm tra thêm tải, bảo mật, trình duyệt/thiết bị thật, khôi phục dữ liệu và khả năng truy cập trước khi triển khai thực tế.

## 11. Lưu ý

MyUIT là dự án sinh viên độc lập, không phải nền tảng chính thức của UIT. Không đăng ký học phần thay người dùng hoặc tự xác minh đăng ký. Xác nhận kế hoạch chỉ là lời xác nhận do người dùng cung cấp.

Mục tiêu có lịch riêng và không tự thành sự kiện trong Lịch. Chuỗi/số ngày học không đo mức độ thành thạo. Nhắc học chỉ hiển thị khi mở ứng dụng; chưa có thông báo nền hoặc email khôi phục mật khẩu. Sự kiện qua đêm cần chia ngày; lịch lặp hiện giới hạn theo tuần và có ngày kết thúc. Một số danh sách cá nhân chưa phân trang.

Dừng ứng dụng bằng Ctrl+C và có thể dùng `docker compose -p myuit stop`; dữ liệu vẫn trong volume. Không dùng `down -v` nếu muốn giữ dữ liệu. Chưa commit, push hoặc triển khai hosting.

## 12. Hủy xác nhận, reset và lịch liên kết

Trong **Kế hoạch đăng ký → Quản lý xác nhận**, chọn **Hủy xác nhận nhóm lớp** hoặc **Reset toàn bộ xác nhận**. Hộp thoại liệt kê nhóm và lịch bị tác động; bạn phải chọn **giữ** hoặc **gỡ** các buổi học trước khi xác nhận. Reset giữ danh sách lớp dự kiến để sửa và xác nhận lại. Xóa phương án cũng có lựa chọn giữ/gỡ nếu còn lịch liên kết. Lịch được phương án khác giữ liên kết và hoạt động cá nhân được bảo vệ.

Trong **Lịch của tôi**, mở lớp rồi chọn **Hủy buổi học này** để ẩn riêng một buổi, giữ nguyên xác nhận nhóm. Danh sách **Buổi học đã hủy** cho phép khôi phục. Muốn gỡ cả nhóm, chọn **Gỡ lịch nhóm lớp** và xác nhận lựa chọn. Lịch giữ lại được ghi rõ trạng thái; xác nhận lại tái sử dụng lịch có sẵn, giữ giờ/phòng đã sửa và các buổi đã hủy. MyUIT không hủy hoặc thay đổi đăng ký trên hệ thống trường.

Cần áp dụng migration mới bằng `npm --workspace backend run db:migrate` trước khi chạy backend đã cập nhật. Dữ liệu cũ được nối quan hệ khi khởi động; lịch bị thiếu được báo để bạn xem xét, không tự tạo lại. Xem [quy tắc vòng đời xác nhận](docs/business-rules/REGISTRATION_CONFIRMATION_LIFECYCLE.md), [hợp đồng API](docs/api/API_GUIDELINES.md) và [luồng giao diện kèm ảnh minh họa](docs/ui-ux/REGISTRATION_CONFIRMATION_MANAGEMENT.md).

## 13. Xác nhận theo nhóm và thu gọn thanh điều hướng

Hộp thoại **Xác nhận lớp đã đăng ký** gom LT/TH phù hợp thành một nhóm. **Chọn tất cả** chỉ chọn các nhóm hợp lệ trong phương án đang mở; nhóm thiếu/sai LT/TH có lý do và không được chọn hàng loạt. Có thể bỏ chọn tất cả hoặc chọn từng nhóm, với bộ đếm cập nhật ngay. Nhóm đã ghi nhận được giữ nguyên. Thao tác chọn chưa lưu dữ liệu: bạn vẫn phải bấm nút xác nhận màu xanh để cập nhật MyUIT; ứng dụng không thực hiện hoặc xác minh đăng ký trên hệ thống trường.

Tiêu đề, bộ chọn chung và bộ đếm luôn hiện ở đầu hộp thoại; nút **Hủy** và **Xác nhận lớp đã đăng ký** luôn hiện ở cuối. Chỉ phần danh sách ở giữa cuộn. Nút **Mã lớp & Script ĐKHP** có nền xanh nhạt và biểu tượng mã lệnh, tiếp tục mở công cụ sao chép/dán mã và tạo script hiện có.

Trên desktop, dùng nút cạnh logo để thu gọn/mở rộng thanh điều hướng từ 240px xuống 72px, nhường thêm chỗ cho lưới thời khóa biểu. Các biểu tượng vẫn có tên truy cập và chú giải khi rê chuột hoặc dùng bàn phím. Lựa chọn được lưu trong trình duyệt và giữ sau khi chuyển trang/tải lại; cần cho phép lưu trữ cục bộ để ghi nhớ qua lần tải trang. Trên mobile, dùng nút menu để mở drawer đầy đủ; thanh biểu tượng không chiếm chiều ngang thường trực. Xem [mô tả giao diện và ảnh minh họa](docs/ui-ux/CONFIRMATION_AND_SIDEBAR_UX.md).

## 14. Buổi tối và thông tin tác giả

### Cập nhật Lịch theo tuần và tiết

**Lịch của tôi** mặc định mở Tuần. Dùng **Hôm nay**, hai mũi tên hoặc **Chọn tuần** để chuyển khoảng xem; Ngày/Tháng vẫn dùng cùng dữ liệu. Biểu mẫu **Thêm sự kiện** chỉ còn tên, phân loại, các thứ trong tuần đang xem, **Từ tiết / Đến tiết** và mô tả. Chọn T2 và T4 sẽ tạo hai sự kiện độc lập trong đúng tuần đó, không lặp sang tuần sau. Có thể lưu khi trùng lịch sau khi đọc cảnh báo. Chọn qua giờ nghỉ trưa tạo một khoảng liên tục và có ghi rõ trong biểu mẫu.

Giờ được lấy từ 10 tiết tham chiếu đã cấu hình. Biểu mẫu không còn nhập giờ, địa điểm hoặc quy tắc lặp. Lịch cũ vẫn giữ nguyên giờ, địa điểm, lặp và các buổi đã chỉnh sửa; khi sửa chỉ tên, giờ cũ không bị làm tròn. Các hoạt động tối cũ vẫn mở/sửa/xóa được; không còn nút tạo mới buổi tối vì chưa có khung tiết tối được xác nhận. Lưu nhiều ngày là một giao dịch; thử lại cùng nội dung sau lỗi phản hồi không tạo trùng. Xem [quy tắc lịch theo tuần](docs/business-rules/WEEK_SCOPED_CALENDAR.md).

**Buổi tối** có đúng hai hàng hoạt động, cùng cột T2–CN với bảng ban ngày; chế độ Ngày chỉ hiện ngày được chọn. Thẻ đậm, căn giữa, ghi tên và giờ thực tế; bấm để xem chi tiết hoặc chỉnh sửa. Nếu một ngày có hơn hai hoạt động, dùng **+N hoạt động** để mở toàn bộ. Hoạt động bắt đầu từ 18:00 hoặc kéo dài sang sau 18:00 được xếp ở đây một lần, kể cả hoạt động 17:30–18:30. Sự kiện kết thúc đúng 18:00 nằm ở khung ban ngày tương ứng. Chủ nhật hiển thị trực tiếp, không qua danh sách riêng.

Lịch tối không tự điểm danh mục tiêu học tập. Lịch lặp cũ và các buổi đã chỉnh sửa/hủy tiếp tục dùng quy tắc hiện có; thao tác tạo mới theo tuần/tiết được mô tả phía trên.

Footer hiện trên các trang chính, gồm cả Kế hoạch đăng ký. Cấu hình tác giả tập trung tại `frontend/src/config/developer.ts`: sửa `ownerName`, và điền `githubUrl`/`portfolioUrl` nếu có liên kết chính xác. Hiện tên là **DuckLock**, hai URL để trống. Footer hiển thị năm hiện tại, không đè nội dung và ghi **Dự án cá nhân · Hỗ trợ sinh viên UIT trong học tập**. Xem [mô tả và ảnh minh họa](docs/ui-ux/EVENING_AND_ATTRIBUTION.md).

## 15. Lịch tháng gọn và giờ ngay dưới nhãn tiết

Lịch **Tháng** có hàng thứ **T2–CN**, mỗi ô chỉ ghi số ngày và tối đa ba tiêu đề môn học/hoạt động trên một dòng. Tên dài có dấu ba chấm; **+N thêm** hoặc bấm số ngày mở toàn bộ sự kiện của ngày đó. Bấm sự kiện để xem đầy đủ mã lớp, giờ thực tế, phòng, giảng viên, tiết học và trạng thái xác nhận khi có. Ngày thuộc tháng liền kề được làm nhạt; hôm nay được đánh dấu. Lịch Ngày/Tuần dùng bảng thống nhất như mô tả phía trên.

Trong **Lịch của tôi**, cột tiết chỉ giữ **Tiết 1–10**; chi tiết sự kiện có tiết theo nguồn và giờ thực tế. Phần “Giờ tham chiếu theo tiết” riêng đã được bỏ. Bảng học kỳ của trang đăng ký tiếp tục có giờ tham chiếu dưới nhãn tiết như trước. Giờ tham chiếu không thay thế giờ thực tế của từng buổi từ tệp nhập.

Kế hoạch đăng ký mặc định dùng tệp UIT, không còn dropdown **Lớp trong lịch**. Khi chưa nhập tệp, ứng dụng hiển thị hướng dẫn nhập. Phương án cũ và bản nháp từ lịch cá nhân vẫn mở được, có ghi rõ nguồn; có thể dùng **Lập phương án từ tệp UIT** để bắt đầu lại từ danh mục đã nhập. Thao tác này không xóa lịch, phương án đã lưu hoặc xác nhận trước đó. Xem [quyết định giao diện](docs/ui-ux/REGISTRATION_PLANNER_REDESIGN.md).
