import type { Metadata } from 'next';
import { GoalDetail } from '@/features/learning-goals/goals-view';

export const metadata: Metadata = {
  title: 'Chi tiết mục tiêu học tập',
  robots: { index: false },
};

export default async function Page({
  params,
}: {
  params: Promise<{ goalId: string }>;
}) {
  const { goalId } = await params;
  return <GoalDetail id={goalId} />;
}
