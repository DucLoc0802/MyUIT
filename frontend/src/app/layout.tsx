import type { Metadata } from 'next';
import { AppProvider } from '@/shell/app-shell/app-provider';
import { AppShell } from '@/shell/app-shell/app-shell';
import { localDate } from '@/domain/learning-goals/goals';
import './globals.css';
import '../styles/interactions.css';
import { sidebarBootstrap } from '@/shell/navigation/sidebar-preference';
import { appearanceBootstrap } from '@/shell/theme/appearance';
import { AppearanceProvider } from '@/shell/theme/appearance-provider';
import { StructuredData } from '@/shell/app-shell/structured-data';
import { ROOT_METADATA } from '@/lib/seo-config';
import { WebAnalytics } from '@/shell/app-shell/web-analytics';
import { PwaClient } from '@/shell/pwa/pwa-client';
import { ConnectivityProvider } from '@/shell/pwa/connectivity';
import { ReleaseExperience } from '@/shell/theme/release-experience';
import { SeasonalProvider } from '@/shell/theme/seasonal-provider';
import { seasonalBootstrap } from '@/shell/theme/seasonal';

export const metadata: Metadata = ROOT_METADATA;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: appearanceBootstrap }} />
        <script dangerouslySetInnerHTML={{ __html: sidebarBootstrap }} />
        <script dangerouslySetInnerHTML={{ __html: seasonalBootstrap }} />
        <StructuredData />
      </head>
      <body>
        <AppearanceProvider>
          <AppProvider today={localDate()}>
            <SeasonalProvider>
              <ConnectivityProvider>
                <PwaClient>
                  <ReleaseExperience>
                    <AppShell>{children}</AppShell>
                  </ReleaseExperience>
                </PwaClient>
              </ConnectivityProvider>
            </SeasonalProvider>
          </AppProvider>
        </AppearanceProvider>
        {process.env.VERCEL_ENV === 'production' && <WebAnalytics />}
      </body>
    </html>
  );
}
