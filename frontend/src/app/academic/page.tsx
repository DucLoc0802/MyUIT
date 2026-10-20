import type { Metadata } from 'next';
import { AcademicView } from '@/components/academic-view';
export const metadata: Metadata = { title: 'Kế hoạch học tập' };
export default function Page() {
  return <AcademicView />;
}
