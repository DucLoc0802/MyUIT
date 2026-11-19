import type { MetadataRoute } from 'next';
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'MyUIT',
    short_name: 'MyUIT',
    description: 'Lịch học và kế hoạch cá nhân, lưu trên thiết bị.',
    lang: 'vi',
    id: '/',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#f4f8ff',
    theme_color: '#1646c8',
    icons: [
      {
        src: '/icons/myuit-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/myuit-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
    ],
  };
}
