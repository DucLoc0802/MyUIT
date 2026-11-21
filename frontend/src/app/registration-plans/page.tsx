import type { Metadata } from 'next';
import { PlansView } from '@/features/registration/plans-view';
export const metadata: Metadata = {
  title: 'Lập phương án đăng ký học phần UIT',
  description: 'Hỗ trợ sinh viên UIT nhập thời khóa biểu Excel, lựa chọn lớp lý thuyết và thực hành, kiểm tra trùng lịch và chuẩn bị đăng ký học phần.',
};
export default function Page() {
  return <PlansView />;
}
