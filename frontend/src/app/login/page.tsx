import type { Metadata } from 'next';
import { AuthView } from '@/components/auth-view';
export const metadata: Metadata = {
  title: 'Đăng nhập',
  robots: { index: false },
};
export default function Page() {
  return <AuthView />;
}
