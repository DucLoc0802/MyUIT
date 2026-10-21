# MyUIT

![Next.js](https://img.shields.io/badge/NEXT.JS-111827?style=for-the-badge&logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TYPESCRIPT-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![NestJS](https://img.shields.io/badge/NESTJS-E0234E?style=for-the-badge&logo=nestjs&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/POSTGRESQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)
![Prisma](https://img.shields.io/badge/PRISMA-2D3748?style=for-the-badge&logo=prisma&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/TAILWIND_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)

**Nền tảng quản lý và lập kế hoạch học tập dành cho sinh viên Trường Đại học Công nghệ Thông tin (UIT) — ĐHQG TP.HCM.**

---

## Giới thiệu

**MyUIT** là dự án phần mềm độc lập được phát triển nhằm giúp sinh viên UIT tổ chức thông tin học tập, quản lý lịch học và chủ động xây dựng kế hoạch học tập trong suốt quá trình đại học.


Thay vì sử dụng nhiều công cụ riêng lẻ để lưu thời khóa biểu, theo dõi điểm số, tra cứu môn học và lập kế hoạch đăng ký học phần, MyUIT hướng đến việc kết nối những nhu cầu này trong một không gian thống nhất.

![Tổng Quan](images/TongQuan.png)

Dự án tập trung vào ba mục tiêu:

- **Tập trung thông tin:** Tra cứu môn học, chương trình đào tạo và dữ liệu học tập cá nhân.
- **Chủ động lập kế hoạch:** Chuẩn bị phương án đăng ký học phần, theo dõi GPA và định hướng các học kỳ tiếp theo.
- **Quản lý học tập:** Sắp xếp lịch học, hoạt động cá nhân và theo dõi mục tiêu học tập.

## Các nhóm tính năng chính

| #   | Tính năng            | Mô tả                                                                                      |
| --- | -------------------- | ------------------------------------------------------------------------------------------ |
| 1   | **Tổng quan**        | Cung cấp cái nhìn tổng quan về lịch học, kế hoạch và hoạt động học tập cá nhân.            |
| 2   | **Lịch của tôi**     | Quản lý thời khóa biểu theo tiết học UIT, lịch học định kỳ và các sự kiện cá nhân.         |
| 3   | **Đăng ký học phần** | Hỗ trợ xây dựng phương án đăng ký, lựa chọn lớp lý thuyết/thực hành và kiểm tra lịch học.  |
| 4   | **Tra cứu môn học**  | Tra cứu mã môn, tên môn, mô tả, tín chỉ và công nghệ liên quan khi có dữ liệu.             |
| 5   | **Tài liệu học tập** | Khám phá 5 website và kênh chia sẻ tài liệu, kiến thức; mở nguồn tham khảo trong tab mới.  |
| 6   | **Kế hoạch học tập** | Quản lý chương trình đào tạo, theo dõi kết quả học tập và lập kế hoạch GPA cho các học kỳ. |
| 7   | **Mục tiêu học tập** | Thiết lập mục tiêu cá nhân, ghi nhận quá trình học và theo dõi chuỗi ngày học tập.         |
| 8   | **Cài đặt**          | Quản lý thông tin cá nhân, giao diện sáng/tối và các tùy chọn ứng dụng.                    |

![Thời khóa biểu](images/TKB.png)

![Đăng ký học phần](images/DKHP.png)

![Tra cứu Môn học](images/MonHoc.png)

![Dự đoán GPA](images/DuDoan.png)

![Mục tiêu học tập](images/MucTieu.png)

---

## Điểm nổi bật

### 1. Thiết kế dành riêng cho sinh viên UIT

MyUIT được xây dựng dựa trên các nhu cầu học tập thường gặp của sinh viên UIT, bao gồm cách tổ chức thời khóa biểu theo tiết, mã lớp học phần, lớp lý thuyết/thực hành và cấu trúc chương trình đào tạo.

### 2. Lập kế hoạch học tập linh hoạt

Sinh viên có thể chủ động phân bổ môn học vào các học kỳ dự kiến, theo dõi tín chỉ và đánh giá tác động của kết quả học tập đến mục tiêu GPA.

Kế hoạch cá nhân được phân biệt với dữ liệu chương trình đào tạo của nhà trường.

Tệp thời khóa biểu UIT `.xlsx` (tối đa 2 MB) được tự động đọc ngay trên thiết bị bằng Web Worker. Sau khi xác nhận quy ước giờ học, bạn có thể tìm lớp, ghép LT/TH và xem xung đột giữa các lớp đã chọn mà không cần tải tệp lên máy chủ. Dữ liệu chỉ được gửi để kiểm tra và lưu khi bấm **Lưu phương án**; bước này chưa tạo lịch học đã xác nhận. Bản xem trước chưa lưu sẽ mất khi tải lại trang. MyUIT không xác minh đăng ký học phần chính thức tại UIT.

### 3. Tra cứu môn học và chương trình đào tạo

Hệ thống có 12 chương trình đào tạo tham khảo, với nhóm kiến thức, môn bắt buộc, tự chọn và yêu cầu tín chỉ từ dữ liệu được cung cấp. Trong Kế hoạch học tập, bạn có thể chọn chương trình, chuyên ngành khi cần, xem phương án tốt nghiệp và thêm môn vào học kỳ tự chọn. Lựa chọn chương trình không làm mất kế hoạch hoặc điểm đã nhập.

Những thông tin chưa được xác minh sẽ không được tự động suy đoán hoặc hiển thị như dữ liệu chính thức.

### 4. Giao diện hiện đại

MyUIT sử dụng phong cách thiết kế lấy cảm hứng từ màu xanh UIT, hỗ trợ Light Mode và Dark Mode, chú trọng khả năng đọc, điều hướng và thao tác trên nhiều kích thước màn hình.

---

## Công nghệ sử dụng

| Thành phần       | Công nghệ                  |
| ---------------- | -------------------------- |
| Frontend         | Next.js, React, TypeScript |
| UI Styling       | Tailwind CSS               |
| Backend hiện tại | NestJS                     |
| Database         | PostgreSQL                 |
| ORM              | Prisma                     |
| API              | REST API, OpenAPI          |
| Development      | Git, GitHub                |

---

## Định hướng phát triển

### Chạy và nhập dữ liệu cục bộ

Sau khi cài dependencies, cấu hình PostgreSQL và `backend/.env`, chạy:

```sh
npm run db:generate
npm run db:migrate
npm run curriculum:build
npm run curriculum:validate
npm run curriculum:import -- --dry-run
npm run curriculum:import -- --apply
```

Mở hai cửa sổ lệnh để chạy `npm run api:dev` và `npm run dev`. Sau khi nhập dữ liệu vào API đang chạy, khởi động lại API để cập nhật bộ nhớ danh mục môn học. Nhập lại cùng dữ liệu không tạo bản ghi trùng. Trên PowerShell chặn `npm.ps1`, dùng `npm.cmd` thay cho `npm`.

Giữ bản `data/` được cung cấp trên máy; dữ liệu đầu vào và tài liệu `docs/` hiện được loại khỏi Git theo cấu hình kho. Bộ dữ liệu đã hiệu chỉnh nằm trong `data/current/`, dữ liệu gốc vẫn được giữ nguyên. Cả 12 chương trình chưa xác minh khóa áp dụng; hệ thống không tự xác nhận đủ điều kiện tốt nghiệp. Hướng dẫn kỹ thuật cục bộ: [tích hợp chương trình đào tạo](docs/data-imports/CURRICULUM_INTEGRATION.md).

### Các bước tiếp theo

Dự án được phát triển theo hướng từng bước hoàn thiện trải nghiệm và độ chính xác của dữ liệu học tập.

- Hoàn thiện sự liên kết giữa các module quản lý học tập.
- Chuẩn hóa dữ liệu môn học và chương trình đào tạo theo ngành, khóa.
- Bổ sung kế hoạch đào tạo tham khảo khi có nguồn dữ liệu phù hợp.
- Nâng cao khả năng theo dõi tiến độ chương trình và lập kế hoạch học tập.
- Cải thiện trải nghiệm sử dụng dựa trên phản hồi của sinh viên UIT.

## Lưu ý

MyUIT là **dự án độc lập, không phải hệ thống chính thức của Trường Đại học Công nghệ Thông tin** và không thay thế các cổng thông tin học tập của nhà trường.

Thông tin môn học, chương trình đào tạo và quy định học tập cần được đối chiếu với nguồn chính thức trước khi sử dụng cho các quyết định quan trọng.

Các công cụ hỗ trợ lập phương án đăng ký học phần không đồng nghĩa với việc đã đăng ký thành công trên hệ thống của trường.

---

**MyUIT — Học tập có kế hoạch, mỗi ngày.**
