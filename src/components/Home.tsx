'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import type { GalleryEntry } from '@/core/gallery';
import { formatMoney, t, type TranslationKey } from '@/i18n';
import { REPOSITORY_URL } from '@/site';
import { getCatalogue } from '@/data/catalogue';
import { OBJECT_ICONS } from '@/data/icons';
import { shapesFor, SHAPE_DIVISOR } from '@/data/shapes';
import { formatDay, RELEASES } from '@/data/changelog';
import { STORAGE_KEY, useEditor } from '@/store/editor';
import ObjectIcon from './ObjectIcon';
import FloorPage, { GAME_STORE_URL, LINK, PRIMARY, QUIET } from './FloorPage';
import { Belt, BeltFloor, Branch, Machine } from './HomeFloor';
import PlanFacts from './PlanFacts';

const latest = RELEASES[0]!;
/** A title run on after a colon: "New on …: a layout gallery". */
const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/** The editor button: the page's one filled action. */
/** A solid secondary button (the grid must not show through it), for the game's store page. */
const SECONDARY = 'inline-flex min-h-12 items-center justify-center rounded border border-[var(--line-strong)] bg-[var(--raised)] px-4 py-2 text-[var(--text-strong)] hover:border-[var(--accent)] hover:bg-[var(--raised-hover)] active:translate-y-px';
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

/**
 * A shot's height in a frame: the picture's own proportions rounded down to
 * whole cells, less the frame's 2 px top border, so the line under it is a
 * grid line. The frame is the size container.
 */
const SHOT_HEIGHT = 'calc(round(down, 100cqw * 630 / 1200, 16px) - 2px)';
/** Column tracks rounded down to whole cells, the last taking what is left, so every edge is a grid line. */
const THIRDS = { '--thirds': 'round(down, (100% - 4rem) / 3, 16px) round(down, (100% - 4rem) / 3, 16px) minmax(0, 1fr)' } as CSSProperties;
const SPLIT = { '--split': 'round(down, (100% - 3rem) * 0.6, 16px) minmax(0, 1fr)' } as CSSProperties;
const FACT_COLUMNS = 'calc(round(down, 100% / 3, 16px) - 2px) round(down, 100% / 3, 16px) minmax(0, 1fr)';

/**
 * The home page is a plan: the editor's grid underfoot, game machines beside
 * the headline, belts with parcels between the sections, and the gallery's
 * best layouts framed on the floor. Pieces can be moved, as in the editor;
 * the page itself only scrolls. The editor lives at /editor.
 */
export default function Home({ entries }: { entries: GalleryEntry[] }) {
  const locale = useEditor((s) => s.locale);
  /** A plan saved in this browser turns the action into "Resume my plan". */
  const [saved, setSaved] = useState(false);
  /** The page's belts: the first, the branch its splitter feeds up the hero, and the lower one. */
  const [belts] = useState(() => new BeltFloor());

  useEffect(() => {
    try {
      const plan = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? 'null') as { placements?: unknown[] } | null;
      setSaved((plan?.placements?.length ?? 0) > 0);
    } catch {
      // Storage refused or damaged: a fresh visitor's button.
    }
  }, []);

  const [lead, ...rest] = entries;
  const money = (value: number) => `$${formatMoney(value, locale)}`;
  const factsOf = (entry: GalleryEntry) => [
    { label: t(locale, 'facts.objects'), value: String(entry.objects) },
    { label: t(locale, 'facts.cost'), value: money(entry.cost) },
    { label: t(locale, 'facts.votes'), value: String(entry.votes) },
  ];

  const action = (
    <div data-snap="h" className="flex flex-wrap items-center gap-4">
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
        {/* The latest change, one line, the rest a click away. */}
        <p data-snap="h" className="mt-8 max-w-md text-sm text-[var(--text-muted)]">
          <a href="/changelog" className={LINK}>
            {t(locale, 'home.latest').replace('{date}', formatDay(latest.date, locale))} {lowerFirst(latest.text[locale].title)}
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
    <FloorPage redo={[saved, entries]}>
      <main className="floor-column px-4 pb-16 md:px-8">
        {hero}

        <Belt locale={locale} floor={belts} />

        <section aria-labelledby="top">
          <div data-snap="h" className="mb-8 flex flex-wrap items-baseline justify-between gap-x-4">
            <h2 id="top" className="text-2xl font-semibold text-[var(--text-strong)]">{t(locale, entries.length > 0 ? 'home.topTitle' : 'home.emptyTitle')}</h2>
            {entries.length > 0 && <a href="/gallery" className={`text-sm ${LINK}`}>{t(locale, 'home.allGallery')}</a>}
          </div>
          {entries.length === 0 ? (
            // Nothing published yet (a fresh site): how to put the first plan there.
            <div className="max-w-md">
              <p data-snap="h" className="text-[var(--text-muted)]">{t(locale, 'home.emptyGallery')}</p>
              <p className="mt-8 flex">
                <a href="/editor" data-snap="w" className={PRIMARY}>{t(locale, saved ? 'home.resume' : 'home.start')}</a>
              </p>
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

        <Belt locale={locale} floor={belts} name="lower" />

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
    </FloorPage>
  );
}
