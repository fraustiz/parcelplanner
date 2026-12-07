'use client';

import { useEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { Moon, Sun } from 'lucide-react';
import type { GalleryEntry } from '@/core/gallery';
import { formatMoney, t, type TranslationKey } from '@/i18n';
import { REPOSITORY_URL } from '@/site';
import { getCatalogue } from '@/data/catalogue';
import { OBJECT_ICONS } from '@/data/icons';
import { shapesFor, SHAPE_DIVISOR } from '@/data/shapes';
import { openingLocale, STORAGE_KEY, useEditor } from '@/store/editor';
import ObjectIcon from './ObjectIcon';
import { Belt, BeltFloor, Branch, CELL, Machine } from './HomeFloor';
import PlanFacts from './PlanFacts';

/** The editor button: the page's one filled action. */
const PRIMARY = 'inline-flex min-h-12 items-center rounded border border-transparent bg-[var(--tint-accent)] px-4 py-2 font-medium text-[var(--accent)] hover:border-[var(--accent)] active:translate-y-px';
/** A solid secondary button (the grid must not show through it), for the game's store page. */
const SECONDARY = 'inline-flex min-h-12 items-center rounded border border-[var(--line-strong)] bg-[var(--raised)] px-4 py-2 text-[var(--text-strong)] hover:border-[var(--accent)] hover:bg-[var(--raised-hover)] active:translate-y-px';
const GAME_STORE_URL = 'https://store.steampowered.com/app/2424010/Parcel_Simulator/';
const KOFI_URL = 'https://ko-fi.com/fraustiz';

const QUIET = 'inline-flex min-h-12 items-center justify-center rounded px-2 py-1 text-[var(--text-muted)] hover:bg-[var(--raised)] hover:text-[var(--text-strong)] active:translate-y-px md:min-h-8';
const LINK = 'underline decoration-dotted underline-offset-2 hover:text-[var(--text-strong)]';

/** Counts an opening from the home page, as the gallery does. */
const countOpen = (entry: GalleryEntry) => navigator.sendBeacon?.(`/api/gallery/${entry.id}/copy`);

/** The three things the editor handles, each beside the object that stands for it in the game. */
const LEGEND: { objectId: string; text: TranslationKey }[] = [
  { objectId: 'BP_ConveyorBelt_Diverter', text: 'home.legend.catalogue' },
  { objectId: 'BP_ConveyorBelt_Elevator', text: 'home.legend.buildings' },
  { objectId: 'BP_StorageRack_Large', text: 'home.legend.storage' },
];

function LegendIcon({ objectId }: { objectId: string }) {
  const locale = useEditor((s) => s.locale);
  const entry = getCatalogue().get(objectId);
  const shapes = shapesFor(objectId, { locale });
  if (!entry || !shapes?.length) return <span className="h-8 w-8" />;
  return (
    <ObjectIcon
      shapes={shapes}
      divisor={SHAPE_DIVISOR}
      footprint={entry.footprint}
      iconPath={OBJECT_ICONS[objectId]}
      className="h-8 w-8 shrink-0"
    />
  );
}

/** Real game objects set beside the headline, at their in-game price. */
const SMALL_MACHINES = [
  'BP_ConveyorBelt_CriteriaScanner_Country',
  'BP_ConveyorBelt_Diverter',
  'BP_ConveyorBelt_Splitter',
];
const TALL_MACHINES = ['BP_ConveyorBelt_Elevator', 'BP_StorageRack_ExtraLarge'];

/** The editor's floor grid, its lines on the container's centre so the content sits on them. */
const FLOOR = {
  backgroundImage: 'linear-gradient(to right, var(--grid-line) 1px, transparent 1px), linear-gradient(to bottom, var(--grid-line) 1px, transparent 1px)',
  backgroundSize: `${CELL}px ${CELL}px`,
  backgroundPosition: `calc(50% - ${CELL / 2}px) 0`,
};

/**
 * A shot's height in a frame: the picture's own proportions rounded down to
 * whole cells, less the frame's 2 px top border, so the line under it is a
 * grid line. The frame is the size container.
 */
const SHOT_HEIGHT = 'calc(round(down, 100cqw * 630 / 1200, 16px) - 2px)';
/** The figures' cells on whole cells too, their hairlines on grid lines (the first less the border). */
const SCREENSHOT_HEIGHT = 'calc(round(down, 100cqw * 399 / 760, 16px) - 4px)';
/** Column tracks rounded down to whole cells, the last taking what is left, so every edge is a grid line. */
const THIRDS = { '--thirds': 'round(down, (100% - 4rem) / 3, 16px) round(down, (100% - 4rem) / 3, 16px) minmax(0, 1fr)' } as CSSProperties;
const SPLIT = { '--split': 'round(down, (100% - 3rem) * 0.6, 16px) minmax(0, 1fr)' } as CSSProperties;
const FACT_COLUMNS = 'calc(round(down, 100% / 3, 16px) - 2px) round(down, 100% / 3, 16px) minmax(0, 1fr)';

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
 * The home page is a plan: the editor's grid underfoot, game machines beside
 * the headline, belts with parcels between the sections, and the gallery's
 * best layouts framed on the floor. Pieces can be moved, as in the editor;
 * the page itself only scrolls. The editor lives at /editor.
 */
export default function Home({ entries }: { entries: GalleryEntry[] }) {
  const locale = useEditor((s) => s.locale);
  const theme = useEditor((s) => s.theme);
  const setLocale = useEditor((s) => s.setLocale);
  const setTheme = useEditor((s) => s.setTheme);
  /** A plan saved in this browser turns the action into "Resume my plan". */
  const [saved, setSaved] = useState(false);
  /** The first belt and the branch its splitter feeds, up the hero. */
  const [belts] = useState(() => new BeltFloor());
  const floor = useRef<HTMLDivElement>(null);
  useSnapToFloor(floor, [locale, theme, saved, entries]);

  useEffect(() => {
    setLocale(openingLocale(navigator.languages ?? [navigator.language]));
    const applied = document.documentElement.dataset.theme;
    if (applied === 'light' || applied === 'dark') setTheme(applied);
    try {
      const plan = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? 'null') as { placements?: unknown[] } | null;
      setSaved((plan?.placements?.length ?? 0) > 0);
    } catch {
      // Storage refused or damaged: a fresh visitor's button.
    }
  }, [setLocale, setTheme]);

  const [lead, ...rest] = entries;
  const money = (value: number) => `$${formatMoney(value, locale)}`;
  const factsOf = (entry: GalleryEntry) => [
    { label: t(locale, 'facts.objects'), value: String(entry.objects) },
    { label: t(locale, 'facts.cost'), value: money(entry.cost) },
    { label: t(locale, 'facts.votes'), value: String(entry.votes) },
  ];

  const action = (
    <div data-snap="h" className="flex flex-wrap items-start gap-4">
      <a href="/editor" data-snap="w" className={PRIMARY}>
        {t(locale, saved ? 'home.resume' : 'home.start')}
      </a>
      <a href="/gallery" data-snap="w" className={QUIET}>{t(locale, 'home.seeGallery')}</a>
    </div>
  );

  const frame = (entry: GalleryEntry, lead: boolean) => (
    <li key={entry.id} data-snap="h" className={`@container relative flex flex-col border-2 border-[var(--line-strong)] bg-[var(--page)] ${lead ? 'md:col-span-2' : ''}`}>
      <a href={`/s/${entry.linkId}`} onClick={() => countOpen(entry)} className="group block">
        <span className={`absolute -top-3 left-3 max-w-[calc(100%-1.5rem)] truncate bg-[var(--page)] px-2 text-sm font-medium text-[var(--text-strong)] group-hover:underline ${lead ? 'md:text-base' : ''}`}>
          {entry.title}
        </span>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`/s/${entry.linkId}/opengraph-image`}
          alt=""
          width={1200}
          height={630}
          loading={lead ? undefined : 'lazy'}
          fetchPriority={lead ? 'high' : undefined}
          className="block w-full bg-[var(--sunken)] object-cover"
          style={{ height: SHOT_HEIGHT }}
        />
      </a>
      <PlanFacts facts={factsOf(entry)} className="flex-1" columns={FACT_COLUMNS} />
    </li>
  );

  const hero = (
    <section className="relative grid gap-12 pt-16 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:gap-x-16">
      <Branch locale={locale} floor={belts} />
      <div>
        <h1 data-snap="h" className="text-4xl font-semibold leading-tight text-[var(--text-strong)] [overflow-wrap:break-word] md:text-5xl">
          {t(locale, 'home.title')}
        </h1>
        <p data-snap="h" className="mt-4 max-w-md text-lg text-[var(--text-muted)]">{t(locale, 'home.sentence')}</p>
        <div className="mt-8">{action}</div>
        {/* The planner only makes sense with the game: the way to it, under the actions. */}
        <p className="mt-4 flex">
          <a href={GAME_STORE_URL} target="_blank" rel="noopener noreferrer" data-snap="w" className={SECONDARY}>
            {t(locale, 'home.buyGame')}
          </a>
        </p>
      </div>
      <div>
        <ul aria-label={t(locale, 'home.machines')} className="flex flex-wrap items-start gap-x-4 gap-y-8">
          <li data-snap="w">
            <ul className="flex flex-col gap-8">
              {SMALL_MACHINES.map((id) => (
                <li key={id} data-snap="h"><Machine id={id} locale={locale} hint={t(locale, 'home.moveKeys')} /></li>
              ))}
            </ul>
          </li>
          {/* On a phone the rack would stand alone on a row of its own. */}
          {TALL_MACHINES.map((id, i) => (
            <li key={id} data-snap="wh" className={i > 0 ? 'max-sm:hidden' : undefined}><Machine id={id} locale={locale} hint={t(locale, 'home.moveKeys')} /></li>
          ))}
        </ul>
        {/* What the prices above add up to in the editor, and what it asks of a visitor. */}
        <p data-snap="h" className="mt-8 text-sm text-[var(--text-muted)]">{t(locale, 'home.machinesNote')}</p>
      </div>
    </section>
  );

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
        <button
          type="button"
          onClick={() => setLocale(locale === 'fr' ? 'en' : 'fr')}
          aria-label={t(locale, 'locale.switch')}
          title={t(locale, 'locale.switch')}
          data-snap="w"
          className={`${QUIET} min-w-12 font-mono md:min-w-8`}
        >
          {t(locale, locale === 'fr' ? 'locale.code.en' : 'locale.code.fr')}
        </button>
        </div>
      </header>

      <main className="floor-column px-4 pb-16 md:px-8">
        {hero}

        <Belt locale={locale} floor={belts} />

        <section aria-labelledby="top">
          <div data-snap="h" className="mb-8 flex flex-wrap items-baseline justify-between gap-x-4">
            <h2 id="top" className="text-2xl font-semibold text-[var(--text-strong)]">{t(locale, entries.length > 0 ? 'home.topTitle' : 'home.emptyTitle')}</h2>
            {entries.length > 0 && <a href="/gallery" className={`text-sm ${LINK}`}>{t(locale, 'home.allGallery')}</a>}
          </div>
          {entries.length === 0 ? (
            // Nothing published yet (a fresh site): the editor in the lead frame,
            // and beside it how to put the first plan there.
            <div className="grid grid-cols-1 items-start gap-8 md:[grid-template-columns:var(--thirds)]" style={THIRDS}>
              <figure className="@container relative border-2 border-[var(--line-strong)] bg-[var(--page)] md:col-span-2">
                <figcaption className="absolute -top-3 left-3 bg-[var(--page)] px-2 text-sm font-medium text-[var(--text-strong)]">
                  {t(locale, 'home.shownScreenshot')}
                </figcaption>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/preview.webp" alt="" width={760} height={399} className="block w-full object-cover" style={{ height: SCREENSHOT_HEIGHT }} />
              </figure>
              <div>
                <p data-snap="h" className="text-[var(--text-muted)]">{t(locale, 'home.emptyGallery')}</p>
                <p className="mt-8 flex">
                  <a href="/editor" data-snap="w" className={PRIMARY}>{t(locale, saved ? 'home.resume' : 'home.start')}</a>
                </p>
              </div>
            </div>
          ) : (
            <ul className="grid grid-cols-1 items-start gap-8 md:[grid-template-columns:var(--thirds)]" style={THIRDS}>
              {lead && frame(lead, true)}
              {rest.length > 0 && (
                <li className="contents md:block">
                  <ul className="flex flex-col gap-8">{rest.map((entry) => frame(entry, false))}</ul>
                </li>
              )}
            </ul>
          )}
        </section>

        <Belt locale={locale} />

        <div className="grid gap-12 md:[grid-template-columns:var(--split)]" style={SPLIT}>
          <section aria-labelledby="legend">
            <h2 id="legend" data-snap="h" className="mb-4 text-2xl font-semibold text-[var(--text-strong)]">{t(locale, 'home.legendTitle')}</h2>
            {/* Rows of four cells, each rule on a grid line; the last rule hangs
                below the list so what follows stays on the grid. */}
            <ul className="mb-[15px] border-b border-[var(--line-strong)]">
              {LEGEND.map(({ objectId, text }) => (
                <li key={objectId} className="flex h-16 items-center gap-4 border-t border-[var(--line-strong)]">
                  <LegendIcon objectId={objectId} />
                  <span>{t(locale, text)}</span>
                </li>
              ))}
            </ul>
            <p data-snap="h" className="text-sm text-[var(--text-muted)]">
              <a href="/guide" className={LINK}>{t(locale, 'home.legend.guide')}</a>
            </p>
          </section>

          <section aria-labelledby="code" className="md:pt-12">
            <h2 id="code" data-snap="h" className="text-2xl font-semibold text-[var(--text-strong)]">{t(locale, 'openSource.title')}</h2>
            <p data-snap="h" className="mt-4 text-[var(--text-muted)]">{t(locale, 'home.openSourceBody')}</p>
            <p data-snap="h" className="mt-4 text-sm">
              <a href={REPOSITORY_URL} target="_blank" rel="noopener noreferrer" className={LINK}>
                {t(locale, 'openSource.link')}
              </a>
            </p>
          </section>
        </div>
      </main>

      <footer data-snap="h" className="border-t border-[var(--line-strong)] bg-[var(--page)]">
        <div className="floor-column flex flex-wrap gap-x-4 gap-y-1 px-4 py-4 text-xs text-[var(--text-faint)] md:px-8">
          <span>
            {t(locale, 'app.disclaimer')}
            <a href={GAME_STORE_URL} target="_blank" rel="noopener noreferrer" className={LINK}>Parcel Simulator</a>
          </span>
          <a href={KOFI_URL} target="_blank" rel="noopener noreferrer" className={LINK}>{t(locale, 'app.donate')}</a>
        </div>
      </footer>
      </div>
    </div>
  );
}
