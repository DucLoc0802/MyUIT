import type { Metadata } from 'next';
import { GoalsView } from '@/features/learning-goals/goals-view';
export const metadata: Metadata = {
  title: 'Mục tiêu học tập và nhật ký học tập',
  description: 'Quản lý mục tiêu học tập, theo dõi chuỗi ngày học và ghi chép tiến độ mỗi ngày với MyUIT.',
};
export default function Page() {
  return <GoalsView />;
}
