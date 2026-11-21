import type { Metadata } from 'next';
import { AcademicView } from '@/features/academic-planner/academic-view';
export const metadata: Metadata = {
  title: 'Kế hoạch học tập và GPA UIT',
  description: 'Lập kế hoạch học tập theo học kỳ, theo dõi tín chỉ và kết quả học tập với MyUIT.',
};
export default function Page() {
  return <AcademicView />;
}
