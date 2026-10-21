import type { NextConfig } from 'next';
const apiOrigin = process.env.API_ORIGIN ?? 'http://127.0.0.1:3001';
// `next typegen` loads production config but does not build or serve the proxy.
const typeGeneration = process.argv.includes('typegen');
if (
  process.env.NODE_ENV === 'production' &&
  !typeGeneration &&
  process.env.NEXT_PUBLIC_DATA_MODE !== 'demo' &&
  !process.env.API_ORIGIN
)
  throw new Error('Production API mode requires an explicit API_ORIGIN');
let parsedApiOrigin: URL;
try {
  parsedApiOrigin = new URL(apiOrigin);
} catch {
  throw new Error('API_ORIGIN must be a valid HTTP(S) origin');
}
if (
  !['http:', 'https:'].includes(parsedApiOrigin.protocol) ||
  parsedApiOrigin.username ||
  parsedApiOrigin.password ||
  parsedApiOrigin.pathname !== '/' ||
  parsedApiOrigin.search ||
  parsedApiOrigin.hash ||
  (process.env.NODE_ENV === 'production' &&
    parsedApiOrigin.protocol !== 'https:' &&
    !['localhost', '127.0.0.1', '[::1]'].includes(parsedApiOrigin.hostname))
)
  throw new Error(
    'API_ORIGIN must be an HTTP(S) origin; remote production backends require HTTPS',
  );
const config: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  devIndicators: false,
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
          {
            key: 'Content-Security-Policy',
            value:
              "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:; connect-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'",
          },
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
        ],
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: '/api/v1/:path*',
        destination: `${parsedApiOrigin.origin}/api/v1/:path*`,
      },
    ];
  },
};
export default config;
