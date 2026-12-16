'use client';

import { useEffect } from 'react';

/** `--panel` of each theme (src/app/globals.css): the top bar's colour. */
const BAR = { dark: '#171a20', light: '#ffffff' } as const;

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
