import type { Metadata } from 'next';
import { AppProvider } from '@/components/app-provider';
import { AppShell } from '@/components/app-shell';
import { localDate } from '@/lib/goals';
import './globals.css';
import { sidebarBootstrap } from '@/lib/sidebar-preference';
import { appearanceBootstrap } from '@/lib/appearance';
import { AppearanceProvider } from '@/components/appearance-provider';
export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: {
    default: 'MyUIT',
    template: '%s | MyUIT',
  },
  description:
    'Thời gian biểu cá nhân, mục tiêu học tập và góc nhìn học tập từ dữ liệu bạn cung cấp.',
};
export const dynamic = 'force-dynamic';
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: appearanceBootstrap }} />
        <script dangerouslySetInnerHTML={{ __html: sidebarBootstrap }} />
      </head>
      <body>
        <AppearanceProvider>
          <AppProvider today={localDate()}>
            <AppShell>{children}</AppShell>
          </AppProvider>
        </AppearanceProvider>
      </body>
    </html>
  );
}
