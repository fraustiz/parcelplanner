'use client';

import { useEffect } from 'react';

/** `--page` of each theme (src/app/globals.css), which shows through the top bar. */
const BAR = { dark: '#0f1115', light: '#f6f7f9' } as const;

/**
 * Gives Chrome on Android, and the installed app (src/app/manifest.ts), a
 * status bar the colour of the top bar, in the theme in use. The manifest's
 * colour is fixed, so it only holds until the page loads.
 */
export default function ThemeColor() {
  useEffect(() => {
    const root = document.documentElement;
    let meta = document.head.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'theme-color';
      document.head.append(meta);
    }
    const paint = () => { meta.content = root.dataset.theme === 'light' ? BAR.light : BAR.dark; };
    paint();
    const watch = new MutationObserver(paint);
    watch.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    return () => watch.disconnect();
  }, []);
  return null;
}
