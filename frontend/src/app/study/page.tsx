import type { Metadata } from 'next';
import { StudyWorkspace } from '@/features/study-workspace/study-workspace';

export const metadata: Metadata = { title: 'Không gian học tập' };

export default function Page() {
  return (
    <>
      <h1>Không gian học tập</h1>
      <StudyWorkspace />
    </>
  );
}
