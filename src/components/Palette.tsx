'use client';

import { useEffect, useMemo, useState } from 'react';
import { getCatalogue, TEST_SINK_ENTRY } from '@/data/catalogue';
import type { Category } from '@/core/types';
import { t } from '@/i18n';
import { useEditor } from '@/store/editor';
import { LIVE_PREVIEW } from '@/store/sim-stats';
import Expansions from './Expansions';
import Experimental from './Experimental';
import PaletteIcon from './PaletteIcon';
import { useIsPhone, useIsTablet } from './use-is-phone';
import WorkshopSettings from './WorkshopSettings';
import ScrollingLabel from './ScrollingLabel';

/**
 * Category order. Scanners go last: they are placed once, while conveyors,
 * routers and racks are picked over and over. The app's own test tile comes
 * after everything the game has.
 *
 * Reserved zones have no section: a zone's size is whatever box the player
 * draws (see src/core/zone.ts).
 */
const ORDER: Exclude<Category, 'zone'>[] = ['conveyor', 'router', 'storage', 'scanner', 'test'];

/** Categories the visitor has folded away. */
const FOLDED_KEY = 'parcelplanner.paletteFolded';

/**
 * Which categories to open shut. Anything unreadable counts as nothing folded,
 * so a bad value never hides objects. Wrapped because localStorage throws
 * rather than returning null in some private and embedded browsers.
 */
function foldedCategories(): Set<string> {
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(FOLDED_KEY) ?? '[]');
    return new Set(Array.isArray(saved) ? saved.filter((c): c is string => typeof c === 'string') : []);
  } catch {
    return new Set();
  }
}

function rememberFolded(folded: ReadonlySet<string>): void {
  try {
    window.localStorage.setItem(FOLDED_KEY, JSON.stringify([...folded]));
  } catch {
    // Storage refused: the fold still applies for this visit.
  }
}

/** `className` shows or hides it per layout (see panel-visibility.ts). */
export default function Palette({ className = 'flex' }: { className?: string }) {
  const locale = useEditor((s) => s.locale);
  const warehouse = useEditor((s) => s.plan.warehouse);
  const startDrag = useEditor((s) => s.startDrag);
  const setPhonePanelOpen = useEditor((s) => s.setPhonePanelOpen);
  /** Picks an object by a click; on a phone the list then gets out of the way
   * of the plan. Not on a drag start: hiding a drag's source cancels the drag. */
  // The armed object's id, if any. The tool stays armed after a drop, so its
  // palette row is highlighted to show what a click will place.
  const armedObjectId = useEditor((s) => s.drag?.objectId);
  const endDrag = useEditor((s) => s.endDrag);
  // No Escape without a keyboard: a phone, or a tablet in the desktop layout.
  const phone = useIsPhone();
  const tablet = useIsTablet();
  const noKeys = phone || tablet;
  const pick = (id: string) => {
    // Tapping the armed row again puts it down.
    if (noKeys && armedObjectId === id) {
      endDrag();
      return;
    }
    startDrag(id);
    setPhonePanelOpen('palette', false);
  };

  const [query, setQuery] = useState('');
  // Read on mount, not during render: the server has no localStorage, and
  // reading it here would cause a hydration mismatch.
  const [folded, setFolded] = useState<ReadonlySet<string>>(() => new Set<string>());
  useEffect(() => setFolded(foldedCategories()), []);

  const grouped = useMemo(() => {
    // The test tile only acts on the preview's parcels.
    const entries = [...getCatalogue().values(), ...(LIVE_PREVIEW ? [TEST_SINK_ENTRY] : [])].filter((e) =>
      e.displayName[locale].toLowerCase().includes(query.toLowerCase()),
    );
    return ORDER.map((category) => ({
      category,
      items: entries.filter((e) => e.category === category),
    })).filter((g) => g.items.length > 0);
  }, [locale, query]);

  return (
    // The inner block keeps the desktop layout of the former block-level aside.
    <aside data-panel="palette" className={`${className} w-72 shrink-0 flex-col overflow-y-auto border-r border-[var(--line)] p-3 phone:absolute phone:inset-y-0 phone:left-0 phone:z-[45] phone:w-[min(18rem,85vw)] phone:bg-[var(--panel)] phone:shadow-lg`}>
      <div>
      {/* Above the objects, since what you own decides where you may build.
          Collapsed by default: it is set once. */}
      <Expansions />
      {/* The workshop's size and doors, in the same place: the shape of the building comes
          before what goes in it. */}
      {warehouse === 'workshop' && <WorkshopSettings />}
      <Experimental />

      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        aria-label={t(locale, 'palette.search')}
        placeholder={t(locale, 'palette.search')}
        className="mb-3 w-full rounded border border-[var(--line-field)] bg-[var(--panel)] px-2 py-1 text-sm outline-none focus-visible:border-[var(--accent)] focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
      />
      {/* Present before there is anything to say, so the message is announced. */}
      <p role="status" className="text-sm text-[var(--text-muted)]">
        {grouped.length === 0 ? t(locale, 'palette.noMatch') : ''}
      </p>
      {grouped.map((group) => (
        // <details>, like Expansions: the browser owns the folding state.
        <details
          key={group.category}
          data-category={group.category}
          className="mb-4 phone:mb-0 tablet:mb-0"
          open={!folded.has(group.category)}
          onToggle={(event) => {
            const next = new Set(folded);
            if ((event.currentTarget as HTMLDetailsElement).open) next.delete(group.category);
            else next.add(group.category);
            setFolded(next);
            rememberFolded(next);
          }}
        >
          <summary className="mb-1 cursor-pointer text-xs phone:mb-0 tablet:mb-0 phone:py-3.5 tablet:py-3.5 uppercase tracking-wide text-[var(--text-faint)]">
            {t(locale, `palette.category.${group.category}`)}
          </summary>
          <ul>
            {group.items.map((entry) => (
              <li key={entry.id}>
                <button
                  draggable
                  onDragStart={(event) => {
                    // Firefox will not start a drag without data. Unused: the
                    // drop reads the store's `drag` state (set by startDrag).
                    event.dataTransfer.setData('text/plain', entry.id);
                    startDrag(entry.id);
                  }}
                  onClick={() => pick(entry.id)}
                  title={entry.category === 'test' ? t(locale, 'testSink.hint') : undefined}
                  aria-pressed={armedObjectId === entry.id}
                  className={`flex w-full cursor-grab items-center justify-between rounded px-2 py-1 phone:min-h-11 text-left text-sm hover:bg-[var(--panel)] ${
                    armedObjectId === entry.id ? 'bg-[var(--tint-accent)] ring-1 ring-inset ring-[var(--accent)]' : ''
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <PaletteIcon entry={entry} locale={locale} />
                    <ScrollingLabel text={entry.displayName[locale]} />
                  </span>
                  <span className="text-[var(--text-faint)]">
                    {entry.category === 'test' ? null : entry.price === null ? '?' : `$${entry.price}`}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </details>
      ))}
      </div>
    </aside>
  );
}
