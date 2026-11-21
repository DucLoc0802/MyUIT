import type { Metadata, MetadataRoute } from 'next';

export const SITE_URL = 'https://myuit.vercel.app';
export const SITE_NAME = 'MyUIT';

export interface RouteSeoPolicy {
  path: string;
  title: string;
  description?: string;
  policy: 'PUBLIC_INDEXABLE' | 'PRIVATE_NOINDEX' | 'UTILITY_NOINDEX';
  changeFrequency?: MetadataRoute.Sitemap[number]['changeFrequency'];
  priority?: number;
}

export const ROUTE_POLICIES: RouteSeoPolicy[] = [
  {
    path: '/',
    title: 'MyUIT — Bản đồ campus và công cụ học tập UIT',
    description:
      'Quản lý thời khóa biểu, lập phương án đăng ký học phần, tra cứu môn học và theo dõi kế hoạch học tập với MyUIT.',
    policy: 'PUBLIC_INDEXABLE',
    changeFrequency: 'weekly',
    priority: 1.0,
  },
  {
    path: '/registration-plans',
    title: 'Lập phương án đăng ký học phần UIT',
    description:
      'Hỗ trợ sinh viên UIT nhập thời khóa biểu Excel, lựa chọn lớp lý thuyết và thực hành, kiểm tra trùng lịch và chuẩn bị đăng ký học phần.',
    policy: 'PUBLIC_INDEXABLE',
    changeFrequency: 'weekly',
    priority: 0.9,
  },
  {
    path: '/courses',
    title: 'Tra cứu môn học và tín chỉ UIT',
    description:
      'Tra cứu thông tin môn học, mã môn, tín chỉ, mô tả và chương trình đào tạo trong MyUIT.',
    policy: 'PUBLIC_INDEXABLE',
    changeFrequency: 'monthly',
    priority: 0.8,
  },
  {
    path: '/academic',
    title: 'Kế hoạch học tập và GPA UIT',
    description:
      'Lập kế hoạch học tập theo học kỳ, theo dõi tín chỉ và kết quả học tập với MyUIT.',
    policy: 'PUBLIC_INDEXABLE',
    changeFrequency: 'weekly',
    priority: 0.7,
  },
  {
    path: '/goals',
    title: 'Mục tiêu học tập và nhật ký học tập',
    description:
      'Quản lý mục tiêu học tập, theo dõi chuỗi ngày học và ghi chép tiến độ mỗi ngày với MyUIT.',
    policy: 'PUBLIC_INDEXABLE',
    changeFrequency: 'weekly',
    priority: 0.6,
  },
  {
    path: '/study-resources',
    title: 'Tài liệu học tập',
    description:
      'Tổng hợp tài liệu học tập, bài giảng và nguồn tham khảo cho sinh viên UIT.',
    policy: 'PUBLIC_INDEXABLE',
    changeFrequency: 'monthly',
    priority: 0.5,
  },
  {
    path: '/dashboard',
    title: 'Tổng quan học tập',
    policy: 'PRIVATE_NOINDEX',
  },
  {
    path: '/campus-map',
    title: 'Bản đồ UIT',
    policy: 'UTILITY_NOINDEX',
  },
  {
    path: '/calendar',
    title: 'Quản lý thời khóa biểu UIT',
    description:
      'Sắp xếp lớp học và lịch cá nhân với công cụ thời khóa biểu MyUIT.',
    policy: 'PRIVATE_NOINDEX',
  },
  {
    path: '/settings',
    title: 'Cài đặt',
    policy: 'PRIVATE_NOINDEX',
  },
  {
    path: '/login',
    title: 'Đăng nhập',
    policy: 'UTILITY_NOINDEX',
  },
  {
    path: '/register',
    title: 'Đăng ký',
    policy: 'UTILITY_NOINDEX',
  },
];

export const ROOT_METADATA: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'MyUIT — Đăng ký học phần, Thời khóa biểu & Kế hoạch học tập UIT',
    template: '%s | MyUIT',
  },
  description:
    'MyUIT giúp sinh viên UIT lập phương án đăng ký học phần, quản lý thời khóa biểu, tra cứu môn học và theo dõi kế hoạch học tập.',
  applicationName: SITE_NAME,
  openGraph: {
    type: 'website',
    siteName: SITE_NAME,
    locale: 'vi_VN',
    url: SITE_URL,
    title: 'MyUIT — Đăng ký học phần, Thời khóa biểu & Kế hoạch học tập UIT',
    description:
      'MyUIT giúp sinh viên UIT lập phương án đăng ký học phần, quản lý thời khóa biểu, tra cứu môn học và theo dõi kế hoạch học tập.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'MyUIT — Đăng ký học phần, Thời khóa biểu & Kế hoạch học tập UIT',
    description:
      'MyUIT giúp sinh viên UIT lập phương án đăng ký học phần, quản lý thời khóa biểu, tra cứu môn học và theo dõi kế hoạch học tập.',
  },
};
