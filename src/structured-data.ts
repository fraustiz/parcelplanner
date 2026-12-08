import { GAME_URL, REPOSITORY_URL, SITE_DESCRIPTION, SITE_URL } from '@/site';

/**
 * Schema.org JSON-LD for the site and its editor: what the site is, that it is free,
 * and which game it is for. Search engines and AI assistants read it to tell
 * ParcelPlanner apart from the many "parcel planner" apps for land plots.
 *
 * Only facts the site can stand behind go here: no ratings, reviews or user
 * counts. Google shows no software rich result without a rating, and an
 * invented one breaks its spam policy.
 */
export function structuredData(): object {
  const site = `${SITE_URL}/`;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${site}#website`,
        url: site,
        name: 'ParcelPlanner',
        description: SITE_DESCRIPTION,
        // What search engines read: French and German are applied in the browser, at the same URLs.
        inLanguage: 'en',
      },
      {
        '@type': 'WebApplication',
        '@id': `${site}#app`,
        name: 'ParcelPlanner',
        alternateName: 'Parcel Simulator warehouse planner',
        url: `${SITE_URL}/editor`,
        description: SITE_DESCRIPTION,
        applicationCategory: 'DesignApplication',
        operatingSystem: 'Any',
        browserRequirements: 'Requires JavaScript. Building a layout needs a mouse and keyboard.',
        inLanguage: 'en',
        isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        image: `${SITE_URL}/og-card.png`,
        screenshot: `${SITE_URL}/preview.webp`,
        license: 'https://www.gnu.org/licenses/agpl-3.0.html',
        sameAs: [REPOSITORY_URL],
        isPartOf: { '@id': `${site}#website` },
        about: { '@type': 'VideoGame', name: 'Parcel Simulator', url: GAME_URL },
      },
    ],
  };
}

/**
 * The JSON as it goes inside <script type="application/ld+json">. `<` is
 * escaped so no string in the data can close the script element.
 */
export function structuredDataScript(): string {
  return JSON.stringify(structuredData()).replace(/</g, '\\u003c');
}
