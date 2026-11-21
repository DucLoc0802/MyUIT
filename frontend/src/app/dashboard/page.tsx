import type { Metadata } from 'next';
import { Dashboard } from '@/features/dashboard/dashboard';
export const metadata: Metadata = {
  title: 'Tổng quan học tập',
  robots: { index: false },
};
export default function Page() {
  return <Dashboard />;
}
