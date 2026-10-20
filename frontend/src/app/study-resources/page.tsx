import type { Metadata } from 'next';
import { StudyResources } from '@/components/study-resources';

export const metadata: Metadata = { title: 'Tài liệu học tập' };

export default function Page() {
  return <StudyResources />;
}
