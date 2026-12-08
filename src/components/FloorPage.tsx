'use client';

import { useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { Moon, Sun } from 'lucide-react';
import { t } from '@/i18n';
import { openingLocale, useEditor } from '@/store/editor';
import { CELL } from './HomeFloor';
import LocaleMenu from './LocaleMenu';

export const GAME_STORE_URL = 'https://store.steampowered.com/app/2424010/Parcel_Simulator/';
const KOFI_URL = 'https://ko-fi.com/fraustiz';

export const QUIET = 'inline-flex min-h-12 items-center justify-center rounded px-2 py-1 text-[var(--text-muted)] hover:bg-[var(--raised)] hover:text-[var(--text-strong)] active:translate-y-px md:min-h-8';
/** The page's main action. */
export const PRIMARY = 'inline-flex min-h-12 items-center rounded border border-transparent bg-[var(--tint-accent)] px-4 py-2 font-medium text-[var(--accent)] hover:border-[var(--accent)] active:translate-y-px';
export const LINK = 'underline decoration-dotted underline-offset-2 hover:text-[var(--text-strong)]';

/** The editor's floor grid, its lines on the container's centre so the content sits on them. */
const FLOOR = {
  backgroundImage: 'linear-gradient(to right, var(--grid-line) 1px, transparent 1px), linear-gradient(to bottom, var(--grid-line) 1px, transparent 1px)',
  backgroundSize: `${CELL}px ${CELL}px`,
  backgroundPosition: `calc(50% - ${CELL / 2}px) 0`,
};

/**
 * Grows every `data-snap` block under `root` to whole cells ("w" its width,
 * "h" its height, "wh" both), so the next block starts on a grid line: text
 * and buttons are as long as their words, the floor is not. Innermost blocks
 * first, so a block is measured around children already snapped.
 */
function useSnapToFloor(root: RefObject<HTMLElement | null>, redo: unknown[]) {
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const snap = () => {
      for (const block of [...el.querySelectorAll<HTMLElement>('[data-snap]')].reverse()) {
        const axes = block.dataset.snap ?? '';
        block.style.minWidth = '';
        block.style.minHeight = '';
        const { width, height } = block.getBoundingClientRect();
        const whole = (size: number) => `${Math.ceil(size / CELL - 0.01) * CELL}px`;
        if (axes.includes('w')) block.style.minWidth = whole(width);
        if (axes.includes('h')) block.style.minHeight = whole(height);
      }
    };
    let frame = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(snap);
    });
    observer.observe(el);
    snap();
    void document.fonts?.ready.then(snap);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [root, ...redo]);
}

/**
 * The pages outside the editor drawn as a plan: the editor's grid underfoot,
 * a four-cell header and the footer, every block snapped to whole cells.
 * `redo` lists what changes the size of the page's text, so it is measured again.
 */
export default function FloorPage({ children, redo = [] }: { children: ReactNode; redo?: unknown[] }) {
  const locale = useEditor((s) => s.locale);
  const theme = useEditor((s) => s.theme);
  const setLocale = useEditor((s) => s.setLocale);
  const setTheme = useEditor((s) => s.setTheme);
  const floor = useRef<HTMLDivElement>(null);
  useSnapToFloor(floor, [locale, theme, ...redo]);

  useEffect(() => {
    setLocale(openingLocale(navigator.languages ?? [navigator.language]));
    const applied = document.documentElement.dataset.theme;
    if (applied === 'light' || applied === 'dark') setTheme(applied);
  }, [setLocale, setTheme]);

  return (
    <div className="h-full overflow-x-clip overflow-y-auto">
      {/* The floor sits on the scrolled content, not on the scroller, so it moves
          with the belts; and it is the window's width, so its middle is the page's. */}
      <div ref={floor} className="min-h-full" style={FLOOR}>
      {/* Four cells tall, its rule drawn on the grid line under it rather than inside. */}
      <header className="relative z-40 h-16 bg-[var(--page)] shadow-[0_1px_0_var(--line-strong)]">
        {/* On a phone the touch targets take the bar's full height, four cells. */}
        <div className="floor-column flex h-full items-center px-4 text-sm max-md:items-stretch md:px-8">
        <a href="/" data-snap="w" className="mr-auto flex min-h-12 items-center gap-2 font-bold md:min-h-8">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="" width={20} height={20} className="h-5 w-5" />
          ParcelPlanner
        </a>
        <nav aria-label={t(locale, 'menu.label')} className="flex items-center max-md:items-stretch">
          <a href="/gallery" data-snap="w" className={QUIET}>{t(locale, 'gallery.open')}</a>
          {/* On a phone the header holds one line; the guide is linked from the legend. */}
          <a href="/guide" data-snap="w" className={`${QUIET} max-sm:hidden`}>{t(locale, 'app.guide')}</a>
        </nav>
        <button
          type="button"
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          aria-label={t(locale, 'theme.switch')}
          title={t(locale, 'theme.switch')}
          data-snap="w"
          className={`${QUIET} min-w-12 md:min-w-8`}
        >
          {theme === 'dark' ? <Sun size={16} aria-hidden /> : <Moon size={16} aria-hidden />}
        </button>
        <LocaleMenu className={`${QUIET} min-w-12 md:min-w-8`} />
        </div>
      </header>

      {children}

      <footer data-snap="h" className="border-t border-[var(--line-strong)] bg-[var(--page)]">
        <div className="floor-column flex flex-wrap gap-x-4 gap-y-1 px-4 py-4 text-xs text-[var(--text-faint)] md:px-8">
          <span>
            {t(locale, 'app.disclaimer')}
            <a href={GAME_STORE_URL} target="_blank" rel="noopener noreferrer" className={LINK}>Parcel Simulator</a>
          </span>
          <a href="/changelog" className={LINK}>{t(locale, 'changelog.title')}</a>
          <a href={KOFI_URL} target="_blank" rel="noopener noreferrer" className={LINK}>{t(locale, 'app.donate')}</a>
        </div>
      </footer>
      </div>
    </div>
  );
}
