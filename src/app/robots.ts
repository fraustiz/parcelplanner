import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/site';

/**
 * Crawlers may index the editor and the gallery. Shared plans (/s/) stay
 * crawlable on purpose: their noindex is a response header, which a crawler
 * barred here would never read.
 *   /suggestions, /gallery/admin  admin pages; 404 without the key, but a keyed link could leak.
 *   /api          not pages, and crawling link ids would burn the read limit.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/suggestions', '/gallery/admin', '/api/'],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
