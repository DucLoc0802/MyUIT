import type { Metadata } from 'next';
import { Dashboard } from '@/components/dashboard';

export const metadata: Metadata = {
  title: 'MyUIT — Công cụ học tập dành cho sinh viên UIT',
  description: 'Quản lý thời khóa biểu, lập phương án đăng ký học phần, tra cứu môn học và theo dõi kế hoạch học tập với MyUIT.',
  alternates: { canonical: 'https://myuit.vercel.app' },
};

export default function Page() {
  return <Dashboard />;
}
