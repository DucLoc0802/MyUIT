import type { Metadata } from 'next';
import { StudyResources } from '@/features/study-resources/study-resources';

export const metadata: Metadata = {
  title: 'Tài liệu học tập',
  description: 'Tổng hợp tài liệu học tập, bài giảng và nguồn tham khảo cho sinh viên UIT.',
};

export default function Page() {
  return <StudyResources />;
}
