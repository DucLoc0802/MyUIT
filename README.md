# MyUIT — Bộ công cụ học tập dành cho sinh viên UIT

![Next.js](https://img.shields.io/badge/NEXT.JS-111827?style=for-the-badge&logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TYPESCRIPT-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/TAILWIND_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![IndexedDB](https://img.shields.io/badge/INDEXEDDB-LOCAL_FIRST-success?style=for-the-badge)

**Nền tảng quản lý và lập kế hoạch học tập độc lập, Local-First dành cho sinh viên Trường Đại học Công nghệ Thông tin (UIT) — ĐHQG TP.HCM.**

---

## 1. Giới thiệu

**MyUIT** là dự án phần mềm độc lập được xây dựng bởi sinh viên nhằm hỗ trợ các bạn sinh viên UIT tổ chức thông tin học tập, quản lý thời khóa biểu, chuẩn bị đăng ký học phần và theo dõi tiến độ đào tạo trong suốt các năm đại học.

Ứng dụng hoạt động theo kiến trúc **Frontend-only & Local-First (ưu tiên dữ liệu cục bộ)**: Mọi dữ liệu học tập cá nhân được lưu trữ trực tiếp và an toàn trong trình duyệt của bạn (IndexedDB), không yêu cầu đăng nhập tài khoản hay kết nối cơ sở dữ liệu máy chủ bên ngoài.

![Tổng Quan](images/TongQuan.png)

---

## 2. Tính năng

Hệ thống cung cấp đầy đủ các công cụ phục vụ đời sống học tập:

1. **Tổng quan (Dashboard):** Xem nhanh lịch học hôm nay, các sự kiện sắp diễn ra, lời nhắn biên tập mỗi ngày và điểm danh mục tiêu học tập.
2. **Lịch của tôi (Personal Timetable):** Thời khóa biểu trực quan theo 11 tiết học chuẩn UIT, quản lý môn học định kỳ và sự kiện cá nhân.
3. **Đăng ký học phần (Registration Planner):**
   - **Nhập Excel UIT:** Tự động đọc và phân tích tệp thời khóa biểu UIT (`.xlsx`, tối đa 2 MB) ngay trên trình duyệt bằng Web Worker.
   - **Chọn LT/TH:** Tự động nhận diện và ghép cặp các lớp lý thuyết và thực hành bắt buộc.
   - **Kiểm tra trùng lịch:** Cảnh báo xung đột thời gian, tuần học chẵn/lẻ (cách tuần) và trùng phòng học tức thời.
   - **Tạo script đăng ký:** Tạo đoạn mã hỗ trợ đăng ký nhanh trên cổng đào tạo của trường.
4. **Tra cứu môn học (Course Catalog):** Danh mục môn học chuẩn hóa với mã môn, số tín chỉ, môn tiên quyết/song hành, mô tả chi tiết và các thẻ công nghệ liên quan.
5. **Tài liệu học tập (Study Resources):** Cổng liên kết chọn lọc đến các nguồn học liệu, bài giảng và tài nguyên công nghệ hữu ích.
6. **Kế hoạch học tập (Academic Planner):** Tự thêm môn vào từng học kỳ từ danh mục hợp nhất 644 mã môn hoặc nhập thủ công, không cần chọn ngành hay thiết lập hồ sơ. Hỗ trợ tìm kiếm không dấu, chọn nhiều môn, sửa/chuyển/xóa môn, điểm thực tế/dự kiến và lần học lại có xác nhận. Nút dưới ô điểm chuyển loại bằng một lần bấm và giữ giá trị; nếu đã có cả hai điểm riêng biệt, nút đổi điểm đang xem, giữ cả hai và GPA vẫn ưu tiên thực tế. Những môn đã tạo theo ngành trước đây vẫn được giữ nguyên. Tín chỉ chưa rõ không được tự đoán hoặc dùng tính GPA; dữ liệu, điểm và loại đang chọn được lưu trên thiết bị sau khi bấm **Lưu kế hoạch**.
7. **Mục tiêu học tập (Learning Goals):** Thiết lập mục tiêu học tập cá nhân, theo dõi chuỗi ngày chuyên cần (streak), ghi chú nhật ký học và đánh giá cảm nhận buổi học.
8. **Sao lưu & Khôi phục (Backup & Restore):** Xuất và nhập toàn bộ dữ liệu học tập dưới định dạng JSON hoặc chuỗi mã hóa TXT an toàn để chuyển đổi giữa các thiết bị.

Ba trang **Đăng ký học phần**, **Kế hoạch học tập** và **Mục tiêu học tập** có nút **Hướng dẫn sử dụng** gần tiêu đề. Hướng dẫn gồm 5/5/4 bước với 14 ảnh thao tác, đọc bằng cách cuộn dọc; tiêu đề và nút **Đã hiểu** luôn hiển thị. Có thể mở ảnh đầy đủ trong thẻ mới để đọc chữ nhỏ. Hướng dẫn không thay đổi dữ liệu học tập.

![Thời khóa biểu](images/TKB.png)

![Đăng ký học phần](images/DKHP.png)

![Tra cứu Môn học](images/MonHoc.png)

![Dự đoán GPA](images/DuDoan.png)

![Mục tiêu học tập](images/MucTieu.png)

---

## 3. Công nghệ

Toàn bộ ứng dụng được xây dựng trên nền tảng công nghệ web hiện đại, chạy hoàn toàn ở phía client (client-side):

- **Framework:** [Next.js 16](https://nextjs.org/) (App Router), [React 19](https://react.dev/)
- **Ngôn ngữ:** [TypeScript](https://www.typescriptlang.org/) (Strict Mode)
- **Styling:** [Tailwind CSS v4](https://tailwindcss.com/)
- **Lưu trữ dữ liệu:** [IndexedDB](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API) (`myuit_local_v1`) kết hợp `BroadcastChannel` đồng bộ đa thẻ
- **Xử lý tệp:** Web Worker + `exceljs` phân tích bảng tính Excel cục bộ
- **Dữ liệu tĩnh:** Bộ dữ liệu chuẩn hóa JSON cho 12 chương trình đào tạo và danh mục môn học UIT
- **Biểu tượng:** [Lucide Icons](https://lucide.dev/)

---

## 4. Kiến trúc: Frontend-only & Local-first

- **Không cần tài khoản:** Không yêu cầu đăng ký hay đăng nhập. Bạn có thể sử dụng ngay lập tức khi mở ứng dụng.
- **Dữ liệu thuộc về bạn:** Mọi dữ liệu về kế hoạch đăng ký, thời khóa biểu, điểm số và nhật ký học tập được lưu cục bộ trong cơ sở dữ liệu IndexedDB của trình duyệt.
- **Xử lý Excel tại chỗ:** Tệp thời khóa biểu UIT được phân tích hoàn toàn trong trình duyệt thông qua Web Worker, không tải tệp lên bất kỳ máy chủ nào.
- **Thuật toán học tập chạy client-side:** Kiểm tra xung đột lịch học, tính toán tín chỉ và dự báo GPA chạy tức thời trên máy của bạn.
- **Không tự động đồng bộ xuyên thiết bị:** Do không sử dụng máy chủ lưu trữ đám mây, dữ liệu không tự đồng bộ giữa các trình duyệt hoặc thiết bị khác nhau. Người dùng chủ động chuyển dữ liệu bằng tính năng Sao lưu/Khôi phục.

---

## 5. Cài đặt và chạy local

Khuyến nghị sử dụng **Node.js 24** trở lên và **npm**:

```sh
# 1. Cài đặt các gói phụ thuộc (chỉ cài đặt frontend)
npm ci

# 2. Khởi chạy môi trường phát triển Next.js
npm run dev
```

Mở trình duyệt tại địa chỉ `http://localhost:3000` để bắt đầu trải nghiệm.

### Các lệnh kiểm thử và kiểm tra chất lượng

```sh
# Kiểm tra định dạng và quy chuẩn mã nguồn (ESLint)
npm run lint

# Kiểm tra an toàn kiểu dữ liệu (TypeScript Typecheck)
npm run typecheck

# Chạy toàn bộ các bài kiểm thử đơn vị và tích hợp (Unit & Integration Tests)
npm test

# Đóng gói bản phát hành sản phẩm (Next.js Production Build)
npm run build

# Chạy bản build sản phẩm trên máy cục bộ
npm run start

# Kiểm tra bản dựng độc lập không chứa bất kỳ mã nguồn backend nào
npm run verify:frontend-source
```

---

## 6. Triển khai (Deployment)

MyUIT được tối ưu hóa để triển khai trên **[Vercel](https://vercel.com/)** dưới dạng ứng dụng Next.js độc lập:

- **Framework Preset:** Next.js
- **Root Directory:** `./` (hoặc cấu hình root workspace trỏ đến `frontend`)
- **Build Command:** `npm run build`
- **Output Directory:** Tự động quản lý bởi Next.js (`.next`)
- **Biến môi trường:** Không yêu cầu bất kỳ biến môi trường bí mật hay chuỗi kết nối cơ sở dữ liệu máy chủ nào.

### Thống kê khách truy cập

MyUIT tích hợp **Vercel Web Analytics** trên bản production của Vercel. Để bắt đầu thu thập, mở dự án trên Vercel → **Analytics → Enable**, sau đó triển khai bản mã mới. Xem **Visitors** (khách truy cập ước tính) và **Page Views** (lượt xem trang) theo khoảng thời gian trong dashboard. Không cần thêm mã GA hay khóa bí mật. Bản local và preview không gửi thống kê.

Số liệu chỉ có từ khi bật và triển khai, không khôi phục được lịch sử truy cập trước đó. Một người có thể được tính lại ở thời điểm hoặc thiết bị khác; đây không phải số người duy nhất tuyệt đối. Trình chặn quảng cáo cũng có thể làm thiếu lượt ghi nhận.

Sự kiện chỉ thống kê trang truy cập: bỏ tham số URL, phần sau dấu `#` và thay mã mục tiêu/môn chi tiết bằng mẫu đường dẫn. Không gửi điểm số, ghi chú, nội dung mục tiêu hay tệp Excel từ bộ nhớ thiết bị; không thêm sự kiện theo dõi thao tác cá nhân. Xem [hướng dẫn chính thức](https://vercel.com/docs/analytics/quickstart) và [cách Vercel xác định khách truy cập](https://vercel.com/docs/analytics/privacy-policy). Việc bật dashboard và triển khai chưa được thực hiện tự động.

---

## 7. Sao lưu dữ liệu

Vì toàn bộ dữ liệu nằm trong IndexedDB của trình duyệt, dữ liệu có thể bị xóa nếu bạn xóa dữ liệu trang web (Clear site data / Clear browsing data) hoặc dùng chế độ ẩn danh (Incognito/Private Mode).

**Khuyến nghị:**

- Hãy định kỳ xuất bản sao lưu qua menu **Cài đặt & Sao lưu**.
- Bạn có thể tải về tệp `.json` hoặc sao chép chuỗi mã hóa `.txt` để lưu vào ghi chú cá nhân và khôi phục lại bất cứ khi nào cần.

---

## 8. Tuyên bố độc lập

> **MyUIT là dự án độc lập phục vụ mục đích hỗ trợ học tập, không phải hệ thống chính thức của Trường Đại học Công nghệ Thông tin — ĐHQG-HCM.**
>
> Ứng dụng không thay thế các cổng thông tin, hệ thống quản lý đào tạo hoặc hệ thống đăng ký học phần chính thức của Nhà trường. Mọi thông tin về môn học, điều kiện tiên quyết, thời khóa biểu và kết quả học tập cần được đối chiếu với thông báo chính thức từ UIT.
