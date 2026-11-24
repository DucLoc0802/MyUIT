import type { NextConfig } from 'next';

const config: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  devIndicators: false,
  async rewrites() {
    return {
      beforeFiles: [],
      afterFiles: [],
      fallback: [
        '/gis',
        '/gis/hotspot/:path*',
        '/gis/scene/:path*',
        '/gis/uit',
        '/gis/imap',
        '/gis/schedule',
        '/gis/transport',
      ].map((source) => ({ source, destination: '/gis/index.html' })),
    };
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'X-MyUIT-Build',
            value: process.env.MYUIT_BUILD_VERSION ?? 'development',
          },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
          {
            key: 'Content-Security-Policy',
            // React's development stack reconstruction needs eval; production does not.
            value: `default-src 'self'; script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : ''}; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:; connect-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'`,
          },
        ],
      },
      {
        source: '/gis/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          {
            key: 'Content-Security-Policy',
            value:
              "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; connect-src 'self' blob: https://api.open-meteo.com" +
              (process.env.CAMPUS_GIS_TILE_BASE_URL?.startsWith('https://')
                ? ' ' + new URL(process.env.CAMPUS_GIS_TILE_BASE_URL).origin
                : '') +
              (process.env.CAMPUS_GIS_SCHEDULE_URL?.startsWith('https://')
                ? ' ' + new URL(process.env.CAMPUS_GIS_SCHEDULE_URL).origin
                : '') +
              "; font-src 'self' data:; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; frame-ancestors 'self'; form-action 'self'",
          },
        ],
      },
      {
        source: '/myuit-connectivity.txt',
        headers: [{ key: 'Cache-Control', value: 'no-store' }],
      },
      {
        source: '/sw.js',
        headers: [
          {
            key: 'Cache-Control',
            value: 'no-cache, no-store, must-revalidate',
          },
          { key: 'Service-Worker-Allowed', value: '/' },
        ],
      },
    ];
  },
};

export default config;
