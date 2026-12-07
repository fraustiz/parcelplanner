import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { formatMoney } from '@/i18n';
import { GAME_URL, OPEN_GRAPH_BASE } from '@/site';
import { guideFacts, type GuideObject } from './facts';

/**
 * A plain page of text for search engines and players who want the numbers
 * before they open the editor. The editor itself is a canvas, so `/editor` gives a
 * crawler almost nothing to read; this page carries the words players search
 * for ("parcel simulator layout", "warehouse", "expansion cost").
 *
 * English only: the searches that reach the site are in English. Every figure
 * comes from src/data through guideFacts(), never typed in here.
 */

const TITLE = 'Parcel Simulator layout guide: warehouse sizes, expansions and prices';
const DESCRIPTION =
  'Plan a Parcel Simulator warehouse layout: the size of both warehouses, what every expansion '
  + 'costs, and the price of each conveyor, scanner, diverter and storage rack.';

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: '/guide' },
  openGraph: { ...OPEN_GRAPH_BASE, title: TITLE, description: DESCRIPTION, url: '/guide' },
  twitter: { title: TITLE, description: DESCRIPTION },
};

const money = (value: number): string => `$${formatMoney(value, 'en')}`;

const link = 'underline decoration-dotted underline-offset-2 hover:text-[var(--text-strong)]';
const cell = 'border-b border-[var(--line-strong)] px-2 py-1 text-left';

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="mt-10">
      <h2 id={id} className="mb-3 text-lg font-semibold text-[var(--text-strong)]">{title}</h2>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

function ObjectTable({ caption, rows }: { caption: string; rows: GuideObject[] }) {
  const racks = rows.some((r) => r.capacity !== null);
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <caption className="mb-1 text-left font-semibold">{caption}</caption>
        <thead>
          <tr className="text-[var(--text-faint)]">
            <th scope="col" className={cell}>Object</th>
            <th scope="col" className={cell}>Size (cells)</th>
            <th scope="col" className={`${cell} text-right`}>Price</th>
            {racks
              ? <th scope="col" className={`${cell} text-right`}>Parcels held</th>
              : <th scope="col" className={`${cell} text-right`}>Fully upgraded</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.name}>
              <th scope="row" className={`${cell} font-normal`}>{row.name}</th>
              <td className={cell}>{row.footprint}</td>
              <td className={`${cell} text-right font-mono`}>{money(row.price)}</td>
              <td className={`${cell} text-right font-mono`}>
                {racks ? row.capacity : row.maxed === null ? 'no upgrades' : money(row.maxed)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function GuidePage() {
  const f = guideFacts();
  const lastMain = f.mainTiers[f.mainTiers.length - 1]!;
  const firstMain = f.mainTiers[0]!;
  const step = f.mainTiers[1]!.price - firstMain.price;

  return (
    // The root layout's body is full height for the editor; this page scrolls.
    <div className="h-full overflow-y-auto">
      <main className="mx-auto max-w-3xl px-4 py-8 leading-relaxed md:px-6">
        <p className="mb-6 text-sm">
          <a href="/" className={link}>ParcelPlanner</a>
          <span className="text-[var(--text-faint)]"> / Layout guide</span>
        </p>

        <h1 className="text-2xl font-bold text-[var(--text-strong)]">Parcel Simulator layout guide</h1>
        <p className="mt-3">
          Everything you need to plan a warehouse layout in{' '}
          <a href={GAME_URL} target="_blank" rel="noopener noreferrer" className={link}>Parcel Simulator</a>{' '}
          before you spend money in game: how big each warehouse is, what the expansions cost, and the
          price and size of every conveyor, scanner, diverter and storage rack. The figures come from the
          game&apos;s data files, the same ones the planner uses.
        </p>
        <p className="mt-3">
          <a
            href="/editor"
            className="inline-block rounded bg-[var(--tint-accent)] px-3 py-2 font-semibold text-[var(--accent)] hover:bg-[var(--raised-hover)]"
          >
            Open the layout planner
          </a>
          <span className="ml-3 text-sm text-[var(--text-faint)]">Free, no account, runs in the browser.</span>
        </p>

        <Section id="sizes" title="How big are the warehouses?">
          <p>
            Sizes are in cells. One cell is the width of a straight conveyor, so a 1×3 object such as a
            bridger or a storage rack takes three cells in a row.
          </p>
          <ul className="list-disc space-y-1 pl-6">
            <li>
              <strong>Main warehouse:</strong> an L shape {f.main.w} cells wide and {f.main.h} deep,{' '}
              {f.main.cells} cells in all. You start with {f.main.startingCells} of them; the{' '}
              {f.main.tiers} expansions each add a {f.main.tierSize} tile.
            </li>
            <li>
              <strong>Second warehouse (Regional Sorting Centre):</strong>{' '}
              a {`${f.second.ground.w}×${f.second.ground.h}`} ground floor with a{' '}
              {`${f.second.upper.w}×${f.second.upper.h}`} mezzanine above part of it. The building costs {money(f.second.price)}; a vertical elevator conveyor
              carries parcels between the two floors.
            </li>
          </ul>
        </Section>

        <Section id="expansions" title="What do the expansions cost?">
          <p>
            Main warehouse expansions start at {money(firstMain.price)} and each one costs{' '}
            {money(step)} more than the last, up to {money(lastMain.price)} for tier {lastMain.tier}.
            All {f.mainTiers.length} come to {money(f.mainExpansionTotal)}. In the second warehouse,
            after the building itself, the {f.secondTiers.length} expansions total{' '}
            {money(f.secondExpansionTotal)}.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <caption className="mb-1 text-left font-semibold">Expansion prices</caption>
              <thead>
                <tr className="text-[var(--text-faint)]">
                  <th scope="col" className={cell}>Tier</th>
                  <th scope="col" className={cell}>Warehouse</th>
                  <th scope="col" className={`${cell} text-right`}>Price</th>
                </tr>
              </thead>
              <tbody>
                {f.mainTiers.map((t) => (
                  <tr key={t.tier}>
                    <th scope="row" className={`${cell} font-normal`}>{t.tier}</th>
                    <td className={cell}>Main</td>
                    <td className={`${cell} text-right font-mono`}>{money(t.price)}</td>
                  </tr>
                ))}
                <tr>
                  <th scope="row" className={`${cell} font-normal`}>{f.second.tier}</th>
                  <td className={cell}>Second (the building)</td>
                  <td className={`${cell} text-right font-mono`}>{money(f.second.price)}</td>
                </tr>
                {f.secondTiers.map((t) => (
                  <tr key={t.tier}>
                    <th scope="row" className={`${cell} font-normal`}>{t.tier}</th>
                    <td className={cell}>Second</td>
                    <td className={`${cell} text-right font-mono`}>{money(t.price)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            In the planner, untick the tiers you do not own yet: the locked part of the grid greys out,
            so you only lay out what you can build today.
          </p>
        </Section>

        <Section id="prices" title="Conveyor, scanner and storage prices">
          <p>
            Upgrades double in price at each level, so the fully upgraded column is the base price plus
            every upgrade. The planner shows both figures for a whole layout.
          </p>
          <ObjectTable caption="Conveyors" rows={f.objects.conveyor} />
          <ObjectTable caption="Joiners, splitters and diverters" rows={f.objects.router} />
          <ObjectTable caption="Scanners" rows={f.objects.scanner} />
          <ObjectTable caption="Storage racks" rows={f.objects.storage} />
        </Section>

        <Section id="tips" title="Tips for a good layout">
          <ul className="list-disc space-y-2 pl-6">
            <li>
              <strong>Plan the whole line before you buy.</strong> A scanner costs as much as{' '}
              {f.scannerInBelts} straight conveyors. Laying the line out first shows the total and stops you buying a piece
              you then have to move.
            </li>
            <li>
              <strong>Scan, then divert.</strong> Each scanner reads one thing (weight, serial number,
              country, cargo type, stamp or prohibited contents). Put the scanners before the diverters
              that act on what they read, and keep the belts between them short.
            </li>
            <li>
              <strong>Leave room to grow.</strong> Expansions arrive one {f.main.tierSize} tile at a
              time, in a fixed order. The planner shows which cells each tier unlocks, so you can lay the
              main line where it will not have to move, with space beside it for the scanners you add
              later.
            </li>
            <li>
              <strong>Cross belts with a bridger</strong> instead of routing round. It spans three cells
              and lets another belt pass under it.
            </li>
            <li>
              <strong>Size storage from your deliveries.</strong> Bigger racks take the same 1×3 space and
              hold more, so in a tight warehouse they pay off. The planner&apos;s storage tool works out how
              many parcels your delivery schedule needs to hold.
            </li>
            <li>
              <strong>Check every exit.</strong> A belt that leads nowhere lets parcels fall off. The
              planner lists every exit leading nowhere so you can find each one.
            </li>
          </ul>
        </Section>

        <Section id="planner" title="Plan your layout in ParcelPlanner">
          <p>
            ParcelPlanner is a free top-down editor for Parcel Simulator warehouses. Place conveyors,
            scanners, diverters and racks on the real floor plan of both warehouses, see the cost as you
            build, and share your layout with a link. You can also import the community&apos;s floor plan
            spreadsheet.
          </p>
          <p>
            <a href="/editor" className={link}>Start planning your warehouse</a>
          </p>
        </Section>

        <p className="mt-12 border-t border-[var(--line)] pt-4 text-xs text-[var(--text-dim)]">
          Community project, not affiliated with the developers of Parcel Simulator. Prices and sizes
          come from the game&apos;s files and may change with an update.
        </p>
      </main>
    </div>
  );
}
