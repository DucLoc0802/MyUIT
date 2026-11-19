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

1. **Tổng quan (Dashboard):** Xem nhanh lịch học hôm nay, lịch thi và deadline sắp tới; deadline quá hạn được tách riêng. Giữ lời nhắn mỗi ngày và điểm danh mục tiêu học tập.
2. **Lịch của tôi:** Hai tab **Thời khóa biểu** (giữ lưới tiết 1–10 và Thứ Hai–Chủ nhật) và **Lịch hoạt động** (tháng/tuần/ngày theo giờ thực tế). Có lịch thi, deadline, hoạt động cá nhân, trạng thái hoàn thành và cảnh báo trùng giờ giữa hai lịch. Buổi học không khớp tiết có khu vực riêng, giữ nguyên giờ nguồn.
   - **Nhập ICS:** Chọn tệp `.ics` tối đa 1 MB. Tệp Portal UIT có cấu trúc nhận diện được sẽ tự đọc, kiểm tra và lưu; không cần phân loại từng lớp. Đã đối chiếu với tệp HK1 2026–2027 do người dùng cung cấp: tuần 09–15/11 có đủ 9 lớp, tuần kế tiếp giữ đúng lịch cách tuần. Giữ UID, quy tắc lặp, mã lớp/môn, tên đầy đủ, giảng viên, phòng và giờ thực tế; số tiết hợp lệ trong nguồn quyết định vị trí trên lưới. LT/TH ưu tiên metadata và danh mục lớp chính xác; suy luận từ cặp mã/lịch cách tuần được ghi rõ, chưa đủ bằng chứng vẫn hiện lớp. Tệp ICS khác vẫn có bước xem trước/phân loại. Nhập lại, kể cả đổi tên tệp Portal, đối chiếu nguồn/UID để tránh trùng; bản có chỉnh sửa cá nhân được giữ và báo bỏ qua. Bản nhập cũ được nhận diện lại khi đọc, không cần xóa lịch hay reset dữ liệu. Không lấy tài khoản Portal, không tải tệp lên máy chủ.
   - **Thẻ lớp Portal:** Hiện mã lớp, tên môn đầy đủ, tiết, phòng và giảng viên theo tệp ICS, kể cả lớp chỉ có 1–2 tiết. Bố cục tương tự Portal, không có nút đề cương hay dòng nguồn nhập trên thẻ; LT/TH chỉ hiện trên thẻ khi tệp ghi rõ. Thông tin nguồn và phân loại bổ sung vẫn xem được khi mở chi tiết. Bản tinh chỉnh thẻ hiện được kiểm tra cục bộ, chưa triển khai.
3. **Đăng ký học phần (Registration Planner):**
   - **Nhập Excel UIT:** Tự động đọc và phân tích tệp thời khóa biểu UIT (`.xlsx`, tối đa 2 MB) ngay trên trình duyệt bằng Web Worker.
   - **Chọn LT/TH:** Tự động nhận diện và ghép cặp các lớp lý thuyết và thực hành bắt buộc.
   - **Kiểm tra trùng lịch:** Cảnh báo xung đột thời gian, tuần học chẵn/lẻ (cách tuần) và trùng phòng học tức thời.
   - **Tạo script đăng ký:** Tạo đoạn mã hỗ trợ đăng ký nhanh trên cổng đào tạo của trường.
   - **So sánh phương án:** Chọn hai phương án đã lưu và một tuần đánh giá chung. Bảng gồm số môn, tổng tín chỉ nguồn, số ngày học/tuần, số ngày học đúng hai môn, độ khó và độ thoải mái; LT/TH cùng môn chỉ tính một lần. Có số chỉ số đỏ và điểm tương đối /10 theo công thức cố định, màu kèm chữ/icon. Ba ưu tiên **Số ngày đến trường ít hơn / Học trễ hơn (tránh bắt đầu lúc 07:30) / Cân bằng** chỉ đổi khuyến nghị, không đổi điểm. Lịch cách tuần được tính theo buổi thực tế; khi thiếu lịch vẫn hiển thị phần đã biết và mã lớp còn thiếu. Thiếu lịch, tín chỉ hoặc trọng số thì chưa chấm đủ. Tín chỉ được tra thêm từ danh mục môn học nếu tệp lớp thiếu hoặc mâu thuẫn, ghi là ước tính, không dùng làm quy định UIT hay thay đổi GPA. Xung đột, ghép LT/TH và chênh lệch tải học có cảnh báo riêng. Hai thời khóa biểu toàn học kỳ vẫn đặt cạnh nhau trên desktop, chuyển A/B trên điện thoại. So sánh không sửa nháp, phương án hay xác nhận đăng ký.
4. **Tra cứu môn học (Course Catalog):** Danh mục môn học chuẩn hóa với mã môn, số tín chỉ, môn tiên quyết/song hành, mô tả chi tiết và các thẻ công nghệ liên quan.
5. **Tài liệu học tập (Study Resources):** Cổng liên kết chọn lọc đến các nguồn học liệu, bài giảng và tài nguyên công nghệ hữu ích.
6. **Kế hoạch học tập (Academic Planner):** Tự thêm môn vào từng học kỳ từ danh mục hợp nhất 644 mã môn hoặc nhập thủ công, không cần chọn ngành hay thiết lập hồ sơ. Hỗ trợ tìm kiếm không dấu, chọn nhiều môn, sửa/chuyển/xóa môn, điểm thực tế/dự kiến và lần học lại có xác nhận. Nút dưới ô điểm chuyển loại bằng một lần bấm và giữ giá trị; nếu đã có cả hai điểm riêng biệt, nút đổi điểm đang xem, giữ cả hai và GPA vẫn ưu tiên thực tế. Những môn đã tạo theo ngành trước đây vẫn được giữ nguyên. Tín chỉ chưa rõ không được tự đoán hoặc dùng tính GPA; dữ liệu, điểm và loại đang chọn được lưu trên thiết bị sau khi bấm **Lưu kế hoạch**.
7. **Mục tiêu học tập (Learning Goals):** Thiết lập mục tiêu học tập cá nhân, theo dõi chuỗi ngày chuyên cần (streak), ghi chú nhật ký học và đánh giá cảm nhận buổi học.
8. **Sao lưu & Khôi phục (Backup & Restore):** Xuất và nhập dữ liệu dưới định dạng JSON hoặc TXT mã hóa Base64, gồm nguồn ICS, quy tắc lặp, chỉnh sửa từng buổi và trạng thái deadline. Base64 không phải mã hóa bảo mật. Bản sao lưu cũ vẫn được kiểm tra và khôi phục tương thích.
9. **Cài ứng dụng và ngoại tuyến (PWA):** Bản build production có manifest và service worker. Sau lần mở trực tuyến, chờ **Cài đặt** báo đã chuẩn bị tài nguyên ngoại tuyến; trạng thái này kiểm tra bộ nhớ đệm thực tế. Các trang công cụ chính, dữ liệu cục bộ và bộ đọc ICS/Excel dùng được offline sau khi chuẩn bị xong. Trang chi tiết mục tiêu/môn học cần từng được mở trực tuyến bằng điều hướng tải trang; nếu chưa có, ứng dụng trở về danh sách kèm giải thích. Khi thiếu cache, chọn **Chuẩn bị ngoại tuyến** lúc có mạng để phục hồi tài nguyên cùng phiên bản. Source map không nằm trong cache bắt buộc, tránh lỗi cài worker khi máy chủ chặn tài nguyên debug. Tài liệu bên ngoài vẫn cần mạng. Cài ứng dụng trong **Cài đặt** hoặc menu trình duyệt; Safari iOS có hướng dẫn thêm vào màn hình chính. Phiên bản mới có nút **Để sau / Cập nhật**, không tự tải lại; phải lưu thay đổi, đóng biểu mẫu và các tab MyUIT khác trước khi cập nhật. Đây không phải đồng bộ đám mây hay thông báo chính xác khi ứng dụng đóng. Việc mở từ biểu tượng trên điện thoại Android/iPhone thật vẫn cần được kiểm tra riêng.

   **Kiểm tra thủ công trên Android Chrome sau khi bản sửa được triển khai:**
   1. Mở MyUIT lúc có mạng, sao lưu dữ liệu sẵn có; không xóa dữ liệu trang hay gỡ ứng dụng để thử.
   2. Nếu có thông báo cập nhật, lưu công việc, đóng các tab MyUIT khác rồi bấm **Cập nhật**.
   3. Trong **Cài đặt**, chờ báo đã chuẩn bị tài nguyên ngoại tuyến; nếu thiếu, chọn **Chuẩn bị ngoại tuyến**.
   4. Cài MyUIT từ Chrome nếu chưa cài; mở từ biểu tượng màn hình chính một lần khi có mạng.
   5. Tắt Wi-Fi và dữ liệu di động, đóng hẳn cửa sổ MyUIT rồi mở lại từ biểu tượng. Kiểm tra giao diện chính tải được và có trạng thái ngoại tuyến.
   6. Mở lịch, phương án đã lưu/so sánh, kế hoạch, mục tiêu, tra cứu môn và Cài đặt; thử nhập tệp ICS/Excel có sẵn trên điện thoại.
   7. Sửa một ghi chú hoặc buổi học, lưu rồi đóng/mở lại khi vẫn offline; dữ liệu phải còn.
   8. Mở một trang chi tiết chưa tải trước đó: phải có thông báo và về danh sách, không quay vô hạn.
   9. Bật lại mạng, xác minh dữ liệu còn nguyên. Khi có phiên bản mới, kiểm tra **Để sau** và việc chặn cập nhật khi còn biểu mẫu chưa lưu.
   10. Ghi lại phiên bản Android/Chrome, URL đang cài và ảnh lỗi nếu có. Kiểm thử Chromium trên máy tính không thay thế việc xác minh trên điện thoại thật.

10. **Có gì mới & giao diện Noel:** Thông báo ngắn theo phiên bản nội dung, mở lại trong **Cài đặt → Có gì mới trong MyUIT** cùng lịch sử đi kèm ứng dụng. Chọn **Không hiển thị lại thông báo này** để ẩn riêng bản hiện tại; đóng khi chưa chọn chỉ ẩn trong phiên của tab, kể cả khi tải lại. Phiên trình duyệt mới có thể hiển thị lại. Thông báo hiện ngay khi ứng dụng tải dữ liệu xong, không đợi thêm để đọc nội dung trang; chỉ hoãn nếu đang có biểu mẫu/thao tác lưu hoặc cập nhật PWA.
11. **Hiệu ứng theo mùa:** Trong **Cài đặt → Hiệu ứng theo mùa**, chọn **Chế độ Noel: Tự động / Bật / Tắt**. Mặc định ở chế độ Tự động: bật từ 15/11 đến hết 10/1 năm sau theo giờ Việt Nam, lặp lại hằng năm. Có thể bật/tắt riêng tuyết rơi và người tuyết; chế độ Tắt ẩn toàn bộ trang trí nhưng giữ các lựa chọn con. Tuyết dừng khi ẩn tab hoặc bật giảm chuyển động trong hệ thống/MyUIT. Tùy chọn giao diện lưu riêng trong trình duyệt, không nằm trong bản sao lưu học tập JSON/TXT; khi bộ nhớ bị chặn, lựa chọn chỉ giữ trong phiên đang mở.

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

Chế độ phát triển cho phép `unsafe-eval` trong CSP để React dựng thông tin gỡ lỗi; bản production vẫn chặn quyền này. Sau khi thay đổi CSP, tải lại toàn bộ trang bằng **Ctrl+Shift+R** để nhận chính sách mới. Không cần xóa dữ liệu trình duyệt.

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

Kiểm tra riêng lỗi console khi tải trang chủ và điều hướng trong môi trường phát triển (desktop/mobile Chromium):

```sh
npm --workspace frontend run test:e2e:dev
```

Lệnh tự mở máy chủ kiểm thử ở cổng 3411 nếu chưa có máy chủ development. Nếu đang chạy `npm run dev`, dùng lại máy chủ đó bằng PowerShell để tránh tranh chấp khóa Next.js:

```powershell
$env:MYUIT_DEV_TEST_URL = 'http://localhost:3000'
npm --workspace frontend run test:e2e:dev
```

Playwright cần có Chromium đã cài; nếu dùng thư mục trình duyệt riêng, đặt `PLAYWRIGHT_BROWSERS_PATH` thành đường dẫn tuyệt đối tới thư mục đó.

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
