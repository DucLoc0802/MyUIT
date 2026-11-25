import type { Metadata } from 'next';
import { Dashboard } from '@/features/dashboard/dashboard';

export const metadata: Metadata = {
  title: 'MyUIT — Bản đồ campus và công cụ học tập UIT',
  description:
    'Khám phá bản đồ 3D UIT, tìm phòng học và truy cập các công cụ học tập cá nhân trong MyUIT.',
  alternates: { canonical: 'https://myuit.vercel.app' },
};

export default function Page() {
  return <Dashboard />;
}
