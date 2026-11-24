# MyUIT — Campus và công cụ học tập dành cho sinh viên UIT

![Next.js](https://img.shields.io/badge/NEXT.JS-111827?style=for-the-badge&logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TYPESCRIPT-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/TAILWIND_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![IndexedDB](https://img.shields.io/badge/INDEXEDDB-LOCAL_FIRST-success?style=for-the-badge)

**Nền tảng quản lý và lập kế hoạch học tập độc lập, Local-First dành cho sinh viên Trường Đại học Công nghệ Thông tin (UIT) — ĐHQG TP.HCM.**

---

## 1. Giới thiệu

**MyUIT** là dự án phần mềm độc lập được xây dựng bởi sinh viên nhằm hỗ trợ các bạn sinh viên UIT tổ chức thông tin học tập, quản lý thời khóa biểu, chuẩn bị đăng ký học phần và theo dõi tiến độ đào tạo trong suốt các năm đại học.

Ứng dụng hoạt động theo kiến trúc **Frontend-only & Local-First (ưu tiên dữ liệu cục bộ)**: Mọi dữ liệu học tập cá nhân được lưu trữ trực tiếp và an toàn trong trình duyệt của bạn (IndexedDB), không yêu cầu đăng nhập tài khoản hay kết nối cơ sở dữ liệu máy chủ bên ngoài.

Trang chủ mới là **bản đồ campus 3D UIT iMap**. Dashboard học tập vẫn có tại **/dashboard**; các URL lịch, đăng ký, tra cứu, kế hoạch, mục tiêu và cài đặt được giữ nguyên. Menu trái và Quick Dock dùng chung điều hướng. Liên kết **/campus-map?room=B4.10** chọn tòa B, mở sơ đồ tầng 4 và thông tin phòng; không phải định vị 3D bên trong phòng.

GIS chạy bằng bản build Vite/React riêng tại **/gis/**, nhúng cùng origin. Dữ liệu học tập vẫn nằm trong IndexedDB hiện có, không được chuyển qua bridge hoặc tải lên GIS backend. Không có gói tải bản đồ offline.

**Glass Workspace (thử nghiệm):** trên bản đồ, sidebar và Quick Dock mở các công cụ học tập trong cửa sổ có thể thu nhỏ, mở rộng, khôi phục và đóng. Chỉ giữ một công cụ: mở công cụ mới sẽ đóng công cụ trước. Chỉ hỏi xác nhận khi công cụ trước có thay đổi chưa lưu hoặc đang ghi dữ liệu; công cụ đã lưu hoặc chỉ xem được chuyển ngay. Thu nhỏ vẫn giữ công cụ hiện tại trong phiên; tải lại trang không cam kết khôi phục bản nháp chưa lưu. Mở trang riêng trong chân cửa sổ để dùng URL học tập thông thường. Tắt **Giao diện cửa sổ thử nghiệm** trong Cài đặt để trở lại điều hướng bằng trang riêng.

HUD trên bản đồ hiển thị lịch hôm nay, buổi học đang diễn ra hoặc tiếp theo trong 62 ngày, mục tiêu đang học và lịch thi/deadline. Dữ liệu lịch dùng API mở rộng hiện có, bao gồm lịch Portal ICS và ngoại lệ; không lấy lịch xem trước ĐKHP làm lịch thật. Điểm danh dùng cơ chế mục tiêu gốc và giữ ghi chú. Điện thoại dùng thanh tóm tắt và bottom sheet; chế độ giảm chuyển động tắt blur.

Nút định vị chỉ gửi mã địa điểm qua bridge. Đã xác minh `B4.10`, `B3.02`, `B9.02`, alias `HTA` → Hội Trường A (tầng 3, phòng 16) và `Sanbongro` → hotspot sân bóng rổ EA. Mã chưa có trên bản đồ giữ nguyên và có thông báo tìm kiếm thủ công.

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

Cuối thanh điều hướng có hai thẻ viền nét đứt **Facebook · Lộc** và **GitHub · Duck Lock**, mở trang cá nhân trong thẻ mới. Khi thu gọn, thẻ giữ biểu tượng và có tên gợi ý; menu điện thoại vẫn hiển thị đầy đủ tên.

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

Sử dụng **Node.js 24.x** và **npm** để khớp CI và cấu hình production:

```sh
# 1. Cài đặt các gói phụ thuộc (chỉ cài đặt frontend)
npm ci

# 2. Khởi chạy môi trường phát triển Next.js
npm run dev
```

Mở trình duyệt tại địa chỉ `http://localhost:3000` để bắt đầu trải nghiệm.

Chế độ phát triển cho phép `unsafe-eval` trong CSP để React dựng thông tin gỡ lỗi; trang học tập production vẫn chặn quyền này. Riêng tài liệu GIS cho phép WebAssembly và blob cần cho renderer, chỉ cho phép MyUIT cùng origin nhúng iframe. Sau khi thay đổi CSP, tải lại toàn bộ trang bằng **Ctrl+Shift+R** để nhận chính sách mới. Không cần xóa dữ liệu trình duyệt.

### Build GIS và cấu hình dữ liệu

`npm run build` build GIS trước rồi build Next.js. Dependency GIS được cài riêng từ lockfile, giữ React 18 độc lập với React 19. `npm run dev` cũng chuẩn bị GIS trước; sau khi sửa mã GIS, chạy lại `npm run gis:build`.

Build mặc định đọc sáu JSON và `map.glb` từ `assets/campus/` trong repository. `CAMPUS_GIS_DATA_DIR` chỉ là override chủ động (đường dẫn tương đối tính từ root MyUIT hoặc đường dẫn tuyệt đối). Build kiểm tra dữ liệu, quan hệ ID và GLB trước khi tạo output có hash; không sử dụng thư mục iMap bên ngoài hay output cũ làm fallback.

Panorama không bắt buộc cho bản đồ 3D. Chưa cấu hình kho ảnh sẽ hiện “Chế độ tham quan 360° chưa khả dụng.” và “Quay lại bản đồ 3D”. Không có route Node đọc tile từ filesystem. Có thể bổ sung `CAMPUS_GIS_TILE_BASE_URL` trỏ đến kho ảnh tĩnh HTTPS/CORS sau này; lịch phòng công khai dùng `CAMPUS_GIS_SCHEDULE_URL` tùy chọn. Giữ HDR ánh sáng trong public assets của GIS.

`CAMPUS_GIS_SCHEDULE_URL` là cấu hình tùy chọn cho lịch phòng công cộng, không phải lịch cá nhân. Thời tiết và lịch phòng không chặn mở bản đồ. Chi tiết: [hướng dẫn tích hợp GIS](integrations/campus-gis/INTEGRATION.md).

**Chưa công bố hoặc triển khai bản tích hợp.** Cần xác nhận quyền phân phối bộ ảnh, mô hình và dữ liệu trước khi xuất bản. MIT trong mã frontend GIS không tự xác nhận quyền đối với mọi tài nguyên.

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

Kiểm thử Glass Workspace/Phase 2 trên bản production (mở server riêng ở cổng 3411 trước, chạy các bộ kiểm thử trong terminal khác):

```sh
npm run start -- --hostname 127.0.0.1 --port 3411
npm --workspace frontend run test:e2e:glass
npm --workspace frontend run test:e2e:phase2-gis
npm --workspace frontend run test:e2e:phase2-regression
```

Các bộ kiểm thử dùng thư mục kết quả riêng trong `.tools/campus-phase2`. Ảnh và dữ liệu trong các ca kiểm thử được tạo trong profile trình duyệt cô lập, không đọc profile cá nhân đang dùng.

---

## 6. Triển khai (Deployment)

Bản tích hợp GIS tự build bằng dữ liệu trong repository; kho panorama là tùy chọn. Không đưa khoảng 649 MiB ảnh vào PWA precache; không tự triển khai trước khi xác nhận quyền phân phối.

MyUIT được tối ưu hóa để triển khai trên **[Vercel](https://vercel.com/)** dưới dạng ứng dụng Next.js độc lập:

- **Framework Preset:** Next.js
- **Root Directory:** thư mục gốc MyUIT, bao gồm `frontend`, `integrations`, `shared` và `scripts`. Nếu hosting chọn riêng `frontend`, phải cho phép đưa các thư mục anh em vào build. Cần kiểm tra preview hosting trước khi phát hành.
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

### Triển khai MyUIT + GIS trên một Vercel Project

Giữ Framework Next.js, Root Directory `frontend`, bật **Include source files outside of the Root Directory in the Build Step**, Build Command `npm run build`, Output Directory mặc định. Node.js được pin `24.x`, cùng major với CI. Giữ cài đặt dependency tự động nếu Vercel nhận đúng root workspace/lockfile; chỉ dùng `cd .. && npm ci --no-audit --no-fund` khi log xác nhận Install Command chạy trong `frontend/` và cài đặt tự động chưa đúng. Các thiết lập dashboard và artifact cloud chưa được xác minh.

`CAMPUS_GIS_DATA_DIR` không bắt buộc; `CAMPUS_GIS_SITE_URL` đặt origin thật cho metadata. Không deploy backend GIS, không đổi route chi tiết course/goal, không bật static export. Next.js vẫn có thể tạo Functions cho các trang chi tiết động hiện có.

Trước deploy phải đưa source GIS, shared contracts, scripts, campus/Glass components, tests và `assets/campus/` vào Git cùng các thay đổi liên quan. `npm run verify:frontend-source` kiểm tra bản source tách biệt, xuất manifest file và báo riêng các file chưa được Git theo dõi; source build thành công chưa có nghĩa checkout từ commit hiện tại đã sẵn sàng. Không commit output GIS, SW, cache, secret hoặc panorama tiles.

### Kiến trúc frontend

Source được tổ chức theo tính năng trong `frontend/src/features/`, phần ứng dụng chung trong `shell/`, quy tắc thuần trong `domain/` và IndexedDB trong `local-db/`. Xem [hướng dẫn kiến trúc frontend](docs/FRONTEND_ARCHITECTURE.md) để thêm module, kiểm tra ranh giới import và chạy các bộ kiểm thử.

### Smart Campus — Phase 3

Chọn **Học tập** trong Dock ở Bản đồ 3D, **Không gian học tập** trong Sidebar ở Tổng quan hoặc mở `/study` để dùng bốn tab **Công việc**, **Mục tiêu**, **Ghi chú** và **Tài liệu**. Công việc có thể đặt hạn, còn Deadline bắt buộc nhập hạn theo dạng `dd/mm/yy`. Tiến độ do bạn tự cập nhật. Nút **Hoàn thành** đưa tiến độ lên 100%. Các mục có hạn hiện trong **Lịch hoạt động** và các hạn đang chờ hiện trên bảng thông tin ở bản đồ.

Nút **Tổng quan** ở góc trên bản đồ đưa bạn về Dashboard và Sidebar MyUIT. Nút **Bản đồ 3D** ở thanh trên mở iMap, Quick Dock và Glass Workspace. MyUIT nhớ lựa chọn trên trình duyệt. Các liên kết phòng học mở bản đồ tạm thời và giữ lựa chọn trang chủ. **Giới thiệu tác giả** mở từ Sidebar hoặc mục **Khác** trên bản đồ.

Tab **Ghi chú** gom ghi chú cá nhân, ghi chú công việc và nhật ký mục tiêu theo ngày, tuần hoặc tháng. Bạn có thể tải từng ghi chú hoặc khoảng đang xem dưới dạng TXT hoặc Markdown. Công việc và ghi chú lưu trong trình duyệt và có trong bản sao lưu toàn bộ MyUIT. Thu nhỏ hoặc đổi tab giữ bản nháp trong phiên. Đăng ký học phần và Kế hoạch học tập tiếp tục mở riêng.

Phase 3.5 đồng bộ HUD, Calendar Glass và giao diện iMap bằng token sáng/tối dùng chung. Lịch hôm nay đếm các buổi thực tế của ngày hiện tại; lớp ở ngày khác có card riêng, ghi rõ ngày, giờ và phòng. Mục tiêu, hạn nộp và lối vào campus được phân biệt bằng nhãn, biểu tượng và màu. Noel xuất hiện trên viền công cụ, tuyết động trên thanh điều hướng và viền công cụ và tôn trọng tùy chọn giảm chuyển động. Kiểm thử bổ sung: `npm --workspace frontend run test:e2e:phase35` (cần production server tại `127.0.0.1:3411`).

- **Dịch vụ sinh viên** mở từ thanh công cụ iMap hoặc `/campus-services`. Bạn có thể tìm theo tên, viết tắt hoặc số phòng, lọc nhóm và mở phòng ban trên iMap. Vị trí được đối chiếu với dữ liệu đi kèm. Danh mục Tài chính hiển thị cả A111 và A113.
- **Địa điểm và dẫn đường:** mở từng phòng hoặc yêu cầu iMap kiểm tra chặng giữa hai buổi liền nhau. Thiếu cổng/graph không nối được sẽ có thông báo; không tự đoán đường, khoảng cách, thời gian đi bộ hoặc vị trí GPS.
- Liên kết cũ `/campus-day` chuyển đến Lịch của tôi và giữ ngày hợp lệ trong liên kết. Trên điện thoại, mở **Tiện ích campus** trên iMap để dùng **Dịch vụ sinh viên**, **Lịch phòng**, **Tuyến xe** và các mục giới thiệu, hướng dẫn.
- Bản đồ 3D và ảnh panorama cần Internet. Khi mất kết nối, MyUIT mở Tổng quan hoặc tiếp tục trang học tập đang dùng. Nếu bạn đang sửa một biểu mẫu trong Glass, MyUIT giữ biểu mẫu để bạn lưu hoặc đóng trước khi chuyển trang.

### Dùng MyUIT ngoại tuyến

Mở MyUIT trực tuyến một lần và kiểm tra dòng **Sẵn sàng sử dụng ngoại tuyến** trong **Cài đặt → Cài MyUIT trên thiết bị**. Nếu báo thiếu tài nguyên, chọn **Chuẩn bị ngoại tuyến** khi có mạng.

Bạn có thể xem Tổng quan, mở Lịch và nhập tệp ICS có sẵn, tra cứu môn học, chỉnh sửa kế hoạch đăng ký và kế hoạch học tập, dùng công việc, mục tiêu, ghi chú và sao lưu dữ liệu trên thiết bị. Mục Tài liệu vẫn hiển thị danh mục. Website, tệp từ các liên kết ngoài và các chức năng bản đồ cần Internet.

Khi kết nối trở lại, MyUIT giữ trang và bản nháp đang mở. Chọn **Bản đồ 3D** khi muốn quay lại iMap. Nếu trình duyệt thu hồi bộ nhớ đã chuẩn bị, kết nối lại để tải tài nguyên ứng dụng.

### Xem lịch trên điện thoại

**Lịch của tôi** mở ở chế độ **Ngày** trên màn hình hẹp, chia lịch thành buổi sáng, chiều và tối theo giờ sự kiện đã lưu. Chọn **Tuần** để cuộn ngang giữa các ngày ngay trong bảng, hoặc **Tháng** để xem tổng quan. Phòng đã được đối chiếu với dữ liệu iMap có thể mở trực tiếp trên bản đồ khi có mạng. Số phòng đã lưu vẫn đọc được khi ngoại tuyến.

Khung giờ tham chiếu dùng để xếp tiết trong lưới tuần được mô tả trong tài liệu kỹ thuật. Lịch ngày và tệp ICS tiếp tục dùng giờ thực tế của sự kiện. [Tài liệu kiến trúc và đối chiếu giờ tiết](docs/FRONTEND_ARCHITECTURE.md#mobile-calendar-and-campus-phase-41)
