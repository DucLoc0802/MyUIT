'use client';

import { Analytics } from '@vercel/analytics/next';
import { analyticsPageUrl } from '@/lib/analytics-privacy';

export function WebAnalytics() {
  return (
    <Analytics
      beforeSend={(event) => {
        if (event.type !== 'pageview') return null;
        const url = analyticsPageUrl(event.url);
        return url ? { ...event, url } : null;
      }}
    />
  );
}
