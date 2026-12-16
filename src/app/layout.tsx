import type { ReactNode } from 'react';
import { cookies, headers } from 'next/headers';
import Script from 'next/script';
import LocaleReady from '@/components/LocaleReady';
import LocaleScript from '@/components/LocaleScript';
import NoInstallBanner from '@/components/NoInstallBanner';
import ThemeColor from '@/components/ThemeColor';
import ThemeScript from '@/components/ThemeScript';
import { ANALYTICS_ENABLED, COUNTED_DOMAIN, STATS_PATH, UMAMI_WEBSITE_ID } from '@/analytics';
import { acceptedLanguages, detectLocale, isLocale, type Locale } from '@/i18n';
import { OPEN_GRAPH_BASE, OPEN_GRAPH_IMAGES, SITE_DESCRIPTION, SITE_URL } from '@/site';
import { structuredDataScript } from '@/structured-data';
import './globals.css';

/**
 * `metadataBase` makes relative URLs absolute, which Open Graph requires:
 * Discord and Reddit drop a relative image. The title leads with the game's
 * name, since that is what players search for.
 */
export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'ParcelPlanner · Parcel Simulator warehouse planner',
  description: SITE_DESCRIPTION,
  alternates: { canonical: '/' },
  // What a pasted link looks like in Discord, Reddit and chat clients.
  openGraph: {
    ...OPEN_GRAPH_BASE,
    title: 'Plan your Parcel Simulator warehouse before you build it',
    description: 'Both warehouses, every conveyor and machine, and what your layout costs.',
    url: '/',
    images: OPEN_GRAPH_IMAGES,
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Plan your Parcel Simulator warehouse before you build it',
    description: 'Free, no account, runs in the browser.',
    images: ['/og-card.png'],
  },
  // Added to an iPhone's home screen, the site opens without Safari's bars:
  // the manifest's `standalone` does it since iOS 16.4 (src/app/manifest.ts),
  // the Apple tag before. `capable` writes only `mobile-web-app-capable`.
  appleWebApp: { title: 'ParcelPlanner', statusBarStyle: 'black' },
  other: { 'apple-mobile-web-app-capable': 'yes' },
};

/**
 * The favicon is `src/app/icon.png`, which the App Router picks up by name, so
 * `metadata` has no icon entry. The header uses a copy at /logo.png, since Next
 * only treats the one in src/app/ as an icon.
 */
/**
 * The visitor's language: the one they picked (a cookie `setLocale` writes, under the
 * localStorage key's name), else their browser's. Search engines send neither, so they read
 * English. Reading the request makes every page render per visit.
 */
async function requestLocale(): Promise<Locale> {
  const picked = (await cookies()).get('parcelplanner.locale')?.value;
  if (isLocale(picked)) return picked;
  return detectLocale(acceptedLanguages((await headers()).get('accept-language')));
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const locale = await requestLocale();
  return (
    <html lang={locale} suppressHydrationWarning>
      {/* Set the theme, and hide a page about to change language (a choice saved
          before the language cookie), before the first paint, so light mode never
          flashes dark and no text jumps. */}
      <head><ThemeScript /><LocaleScript /></head>
      <body>
        {/* Schema.org description of the site (src/structured-data.ts). */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: structuredDataScript() }}
        />
        <LocaleReady locale={locale}>{children}</LocaleReady>
        <NoInstallBanner />
        <ThemeColor />
        {/* Visitor counting (src/analytics.ts). Both exclusions are required:
            the fragment carries plans (#p=) and link ids (#s=), and the query
            carries the admin key on /suggestions?key=. */}
        {ANALYTICS_ENABLED && <Script
          src={`${STATS_PATH}/script.js`}
          strategy="afterInteractive"
          data-website-id={UMAMI_WEBSITE_ID}
          data-host-url={STATS_PATH}
          data-domains={COUNTED_DOMAIN}
          data-exclude-hash="true"
          data-exclude-search="true"
        />}
      </body>
    </html>
  );
}
