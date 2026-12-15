'use client';

import { t } from '@/i18n';
import { useEditor } from '@/store/editor';

/** The game this plans for. App id 2424010, checked against the store page:
 * several games have near-identical names. */
const GAME_STORE_URL = 'https://store.steampowered.com/app/2424010/Parcel_Simulator/';

/** Where a donation goes. A plain URL, no widget or embed, so the site sets no cookies. */
const KOFI_URL = 'https://ko-fi.com/fraustiz';

/**
 * The disclaimer and the site links: in the status bar on a desktop, at the
 * foot of the menu on a phone.
 */
export default function FooterLinks() {
  const locale = useEditor((s) => s.locale);
  // The app serves data extracted from the game, so it says it is not
  // official. Truncated in the desktop bar.
  return (
    <span className="min-w-0 basis-full text-[var(--text-dim)] desktop:basis-auto desktop:truncate">
      {t(locale, 'app.disclaimer')}
      <a
        href={GAME_STORE_URL}
        target="_blank"
        // noreferrer as well as noopener, so the opened page cannot read the referrer.
        rel="noopener noreferrer"
        className="inline-flex min-h-11 items-center underline decoration-dotted underline-offset-2 hover:text-[var(--text-strong)] desktop:inline desktop:min-h-0"
      >
        Parcel Simulator
      </a>
      {' · '}
      {/* The text page with the warehouse sizes and prices; the editor
          itself gives search engines almost nothing to read. */}
      <a
        href="/guide"
        className="inline-flex min-h-11 items-center underline decoration-dotted underline-offset-2 hover:text-[var(--text-strong)] desktop:inline desktop:min-h-0"
      >
        {t(locale, 'app.guide')}
      </a>
      {' · '}
      {/* A link, never the Ko-fi widget, whose scripts and cookies would
          need a consent banner. After the disclaimer, so "not affiliated"
          is read before any mention of money. */}
      <a
        href={KOFI_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-11 items-center underline decoration-dotted underline-offset-2 hover:text-[var(--text-strong)] desktop:inline desktop:min-h-0"
      >
        {t(locale, 'app.donate')}
      </a>
    </span>
  );
}
