'use client';

import { useEffect } from 'react';

/**
 * The web app manifest (src/app/manifest.ts) makes the site installable, and
 * Chrome on Android may then offer it in a banner at the bottom of the page,
 * over the editor's action bar. Cancelling the offer keeps the banner away;
 * installing from the browser's menu still works.
 */
export default function NoInstallBanner() {
  useEffect(() => {
    const keepAway = (event: Event) => event.preventDefault();
    window.addEventListener('beforeinstallprompt', keepAway);
    return () => window.removeEventListener('beforeinstallprompt', keepAway);
  }, []);
  return null;
}
