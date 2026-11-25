import type { Metadata } from 'next';
import { AuthView } from '@/shell/app-shell/auth-view';
export const metadata: Metadata = {
  title: 'Đăng nhập',
  robots: { index: false },
};
export default function Page() {
  return <AuthView />;
}
