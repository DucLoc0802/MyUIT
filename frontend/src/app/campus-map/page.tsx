import type { Metadata } from 'next';
import { Dashboard } from '@/features/dashboard/dashboard';
export const metadata: Metadata = {
  title: 'Bản đồ UIT',
  alternates: { canonical: '/' },
  robots: { index: false },
};
export default function Page() {
  return <Dashboard />;
}
