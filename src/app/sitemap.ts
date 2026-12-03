import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/site';

/** The site has a single page; the sitemap still tells search engines it exists. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: SITE_URL,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 1,
    },
  ];
}
