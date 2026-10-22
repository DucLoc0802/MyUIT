import type { MetadataRoute } from 'next';
import { ROUTE_POLICIES, SITE_URL } from '../lib/seo-config.ts';

export default function sitemap(): MetadataRoute.Sitemap {
  return ROUTE_POLICIES.filter((r) => r.policy === 'PUBLIC_INDEXABLE').map(
    (r) => ({
      url: r.path === '/' ? SITE_URL : `${SITE_URL}${r.path}`,
      changeFrequency: r.changeFrequency ?? 'weekly',
      priority: r.priority ?? 0.5,
    }),
  );
}
