import type { MetadataRoute } from 'next';
import { SITE_DESCRIPTION } from '@/site';
import { PAGE } from '@/theme-page';

/**
 * Lets the site be added to a phone's home screen as an app that opens the
 * editor without the browser's bars. On an iPhone it is the only way to: Safari
 * has no full screen for a page (src/components/FullscreenButton.tsx). The
 * icons come from scripts/build-app-icons.mjs; both colours are the dark
 * theme's `--page`, until src/components/ThemeColor.tsx follows the theme.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'ParcelPlanner',
    short_name: 'ParcelPlanner',
    description: SITE_DESCRIPTION,
    start_url: '/editor',
    display: 'standalone',
    background_color: PAGE.dark,
    theme_color: PAGE.dark,
    icons: [
      { src: '/app-icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/app-icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  };
}
