import type { Metadata } from 'next';
import { AuthView } from '@/components/auth-view';
export const metadata: Metadata = {
  title: 'Đăng ký',
  robots: { index: false },
};
export default function Page() {
  return <AuthView register />;
}
