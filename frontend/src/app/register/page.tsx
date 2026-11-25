import type { Metadata } from 'next';
import { AuthView } from '@/shell/app-shell/auth-view';
export const metadata: Metadata = {
  title: 'Đăng ký',
  robots: { index: false },
};
export default function Page() {
  return <AuthView register />;
}
