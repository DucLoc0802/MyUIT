export interface GuideStep {
  id: string;
  title: string;
  description: string;
  imageSrc: string;
  imageAlt: string;
  note?: string;
}
export interface GuideDefinition {
  id: 'registration' | 'academic' | 'goals';
  title: string;
  subtitle: string;
  steps: readonly GuideStep[];
}

export const guides = {
  registration: {
    id: 'registration',
    title: 'Hướng dẫn đăng ký học phần',
    subtitle:
      'Hướng dẫn nhập thời khóa biểu, chọn lớp và lưu phương án đăng ký học phần.',
    steps: [
      {
        id: 'import',
        title: 'Nhập thời khóa biểu UIT',
        description:
          'Truy cập trang Đăng ký học phần và nhấn Nhập tệp UIT. Chuẩn bị tệp thời khóa biểu Excel tải từ hệ thống của trường; MyUIT không tự tải thời khóa biểu.',
        imageSrc: '/guides/registration/DKHP-guide-1.png',
        imageAlt: 'Vị trí nút Nhập tệp UIT trên trang Đăng ký học phần',
      },
      {
        id: 'file',
        title: 'Chọn tệp thời khóa biểu',
        description:
          'Chọn tệp Excel UIT (.xlsx, tối đa 2 MB) từ thiết bị. MyUIT đọc tệp ngay trong trình duyệt để hiển thị môn học và các lớp có thể lựa chọn.',
        imageSrc: '/guides/registration/DKHP-guide-2.png',
        imageAlt: 'Hộp thoại chọn tệp Excel thời khóa biểu UIT trên thiết bị',
        note: 'Tệp được xử lý trên thiết bị, không tải lên máy chủ.',
      },
      {
        id: 'classes',
        title: 'Tìm môn học và chọn lớp',
        description:
          'Tìm theo mã môn, tên môn, mã lớp hoặc giảng viên. Mở nhóm môn và chọn các lớp lý thuyết, thực hành phù hợp; kiểm tra tiết học, phòng và yêu cầu ghép nhóm LT/TH.',
        imageSrc: '/guides/registration/DKHP-guide-3.png',
        imageAlt:
          'Ô tìm kiếm và lựa chọn lớp lý thuyết, thực hành trong nhóm môn',
        note: 'Lớp chưa có lịch cố định chưa được kiểm tra trùng lịch đầy đủ. Đối chiếu thêm với các hoạt động trong Lịch của tôi.',
      },
      {
        id: 'save',
        title: 'Lưu phương án đăng ký',
        description:
          'Nhấn Lưu phương án để giữ danh sách lớp đã chọn trên thiết bị. Mở lại trong Phương án đã lưu khi cần xem hoặc chỉnh sửa.',
        imageSrc: '/guides/registration/DKHP-guide-4.png',
        imageAlt: 'Nút Lưu phương án phía trên thời khóa biểu xem trước',
        note: 'Nhớ lưu trước khi tải lại trang. Lưu phương án không đăng ký lớp trên hệ thống trường.',
      },
      {
        id: 'confirm',
        title: 'Xác nhận lớp đã đăng ký thành công',
        description:
          'Sau khi đăng ký thành công trên hệ thống trường, nhấn Xác nhận lớp đã đăng ký trong phương án đã lưu và chọn các nhóm lớp thực tế. Các buổi học có lịch của nhóm được xác nhận sẽ được thêm vào Lịch của tôi.',
        imageSrc: '/guides/registration/DKHP-guide-5.png',
        imageAlt: 'Nút Xác nhận lớp đã đăng ký bên dưới phương án học phần',
        note: 'MyUIT hỗ trợ lập phương án và quản lý lịch học, không thực hiện đăng ký học phần thay bạn. Lớp chưa có giờ cố định vẫn cần tự đối chiếu.',
      },
    ],
  },
  academic: {
    id: 'academic',
    title: 'Hướng dẫn lập kế hoạch học tập',
    subtitle: 'Hướng dẫn thêm môn, nhập điểm và theo dõi GPA dự kiến.',
    steps: [
      {
        id: 'semester',
        title: 'Chọn học kỳ muốn lập kế hoạch',
        description:
          'Tìm học kỳ muốn sắp xếp môn học rồi nhấn Thêm môn học. Bạn tự tổ chức kế hoạch, không cần chọn ngành và không đăng ký chương trình chính thức qua thao tác này.',
        imageSrc: '/guides/academic/DuDoan-guide-1.png',
        imageAlt: 'Nút Thêm môn học trong thẻ học kỳ đã chọn',
      },
      {
        id: 'search',
        title: 'Tìm môn trong danh mục UIT',
        description:
          'Nhập mã môn hoặc tên môn, có thể tìm không dấu. Danh mục tham khảo hợp nhất không lọc theo ngành. Nếu không tìm thấy môn cần thiết, chọn Nhập môn thủ công.',
        imageSrc: '/guides/academic/DuDoan-guide-2.png',
        imageAlt: 'Ô tìm môn theo mã hoặc tên trong hộp thoại Thêm môn học',
      },
      {
        id: 'add',
        title: 'Chọn và thêm môn học',
        description:
          'Đánh dấu một hoặc nhiều môn, sau đó nhấn Thêm môn đã chọn (nút hiển thị số môn đã chọn). Các môn xuất hiện trong học kỳ tương ứng.',
        imageSrc: '/guides/academic/DuDoan-guide-3.png',
        imageAlt: 'Môn đã đánh dấu và nút Thêm 1 môn đã chọn',
        note: 'Tín chỉ chưa rõ cần tự đối chiếu, không được tự dùng tính GPA. Môn học lại hoặc cải thiện có bước xác nhận riêng.',
      },
      {
        id: 'grades',
        title: 'Nhập điểm và lưu kế hoạch',
        description:
          'Nhập điểm từ 0 đến 10, tối đa một chữ số thập phân. Bấm nút dưới ô điểm để chuyển Dự kiến ↔ Thực tế bằng một lần bấm, giữ nguyên giá trị. Sau khi chỉnh sửa, nhấn Lưu kế hoạch.',
        imageSrc: '/guides/academic/DuDoan-guide-4.png',
        imageAlt: 'Ô nhập điểm môn học và nút Lưu kế hoạch',
        note: 'Ảnh chụp dùng giao diện nút cũ. Hiện nút chuyển ngay, không mở danh sách. Nếu đã lưu hai điểm riêng biệt, nút đổi điểm đang xem và giữ cả hai; GPA vẫn ưu tiên thực tế. Điểm thực tế do bạn nhập, điểm dự kiến dùng để mô phỏng.',
      },
      {
        id: 'gpa',
        title: 'Theo dõi và mô phỏng GPA',
        description:
          'Xem điểm trung bình thực tế, điểm dự kiến cuối kế hoạch và đặt mục tiêu điểm trung bình tích lũy. Điều chỉnh điểm dự kiến để xem kết quả mô phỏng thay đổi ngay.',
        imageSrc: '/guides/academic/DuDoan-guide-5.png',
        imageAlt: 'Kết quả điểm trung bình dự kiến và ô mục tiêu điểm tích lũy',
        note: 'Kết quả chỉ tham khảo theo dữ liệu và giả định bạn nhập, không phải bảng điểm chính thức hay xác nhận đủ điều kiện tốt nghiệp. Lưu kế hoạch và sao lưu định kỳ trước khi xóa dữ liệu trình duyệt.',
      },
    ],
  },
  goals: {
    id: 'goals',
    title: 'Hướng dẫn mục tiêu học tập',
    subtitle: 'Tạo mục tiêu, điểm danh và theo dõi quá trình học mỗi ngày.',
    steps: [
      {
        id: 'create',
        title: 'Tạo mục tiêu học tập',
        description:
          'Truy cập Mục tiêu học tập và nhấn Tạo mục tiêu ở đầu trang hoặc trong vùng chưa có mục tiêu để bắt đầu theo dõi việc học.',
        imageSrc: '/guides/goals/MucTieu-guide-1.png',
        imageAlt: 'Nút Tạo mục tiêu trên trang Mục tiêu học tập',
      },
      {
        id: 'setup',
        title: 'Thiết lập mục tiêu',
        description:
          'Nhập tên, mô tả nếu cần, ngày bắt đầu và ngày kết thúc, sau đó nhấn Tạo mục tiêu để lưu.',
        imageSrc: '/guides/goals/MucTieu-guide-2.png',
        imageAlt:
          'Biểu mẫu tên, mô tả, ngày bắt đầu, ngày kết thúc và nhắc học',
        note: 'Nhắc học chỉ hiển thị khi mở ứng dụng, không gửi thông báo nền. Mục tiêu không tự xuất hiện trong Lịch của tôi.',
      },
      {
        id: 'check-in',
        title: 'Điểm danh mỗi ngày',
        description:
          'Trong thẻ mục tiêu, nhấn Điểm danh hôm nay để ghi nhận ngày đã học. Mở biểu tượng quyển sổ để viết nhật ký; ngày đã học và chuỗi ngày học dựa trên điểm danh.',
        imageSrc: '/guides/goals/MucTieu-guide-3.png',
        imageAlt:
          'Nút Điểm danh hôm nay và biểu tượng mở nhật ký trong thẻ mục tiêu',
        note: 'Điểm danh và ghi chú là hai thao tác độc lập. Lưu ghi chú không tự điểm danh; bỏ điểm danh vẫn giữ ghi chú.',
      },
      {
        id: 'journal',
        title: 'Ghi lại buổi học',
        description:
          'Viết điều đã học trong ngày, chọn mức độ hài lòng 1–10 nếu muốn, rồi nhấn Lưu ghi chú. Dùng nút Điểm danh riêng khi muốn ghi nhận ngày đã học.',
        imageSrc: '/guides/goals/MucTieu-guide-4.png',
        imageAlt:
          'Nhật ký với ô ghi chú, mức độ hài lòng và nút Lưu ghi chú riêng',
        note: 'Đánh giá 1–10 là cảm nhận cá nhân về buổi học, không phải điểm kiểm tra kiến thức.',
      },
    ],
  },
} as const satisfies Record<GuideDefinition['id'], GuideDefinition>;
