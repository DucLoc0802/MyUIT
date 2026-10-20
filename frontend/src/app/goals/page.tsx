import type { Metadata } from 'next';
import { GoalsView } from '@/components/goals-view';
export const metadata: Metadata = { title: 'Mục tiêu học tập' };
export default function Page() {
  return <GoalsView />;
}
