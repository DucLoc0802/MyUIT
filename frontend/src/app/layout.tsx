import type { Metadata } from 'next';
import { AppProvider } from '@/components/app-provider';
import { AppShell } from '@/components/app-shell';
import { localDate } from '@/lib/goals';
import './globals.css';
import { sidebarBootstrap } from '@/lib/sidebar-preference';
import { appearanceBootstrap } from '@/lib/appearance';
import { AppearanceProvider } from '@/components/appearance-provider';
import { StructuredData } from '@/components/structured-data';
import { ROOT_METADATA } from '@/lib/seo-config';
import { WebAnalytics } from '@/components/web-analytics';

export const metadata: Metadata = ROOT_METADATA;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: appearanceBootstrap }} />
        <script dangerouslySetInnerHTML={{ __html: sidebarBootstrap }} />
        <StructuredData />
      </head>
      <body>
        <AppearanceProvider>
          <AppProvider today={localDate()}>
            <AppShell>{children}</AppShell>
          </AppProvider>
        </AppearanceProvider>
        {process.env.VERCEL_ENV === 'production' && <WebAnalytics />}
      </body>
    </html>
  );
}
