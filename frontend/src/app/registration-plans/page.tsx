import type { Metadata } from 'next';
import { PlansView } from '@/components/plans-view';
export const metadata: Metadata = { title: 'Đăng ký học phần' };
export default function Page() {
  return <PlansView />;
}
