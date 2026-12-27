'use client';

import {
  memo, useEffect, useLayoutEffect, useRef, useState,
  type KeyboardEvent, type PointerEvent, type ReactNode, type RefObject,
} from 'react';
import { homeSimContext, type HomeDoor, type HomePiece } from '@/core/home-belts';
import { EMPTY_SIM, rerouteSim, stepSim, type SimContext, type SimState } from '@/core/live-sim';
import { secondsPerCell } from '@/core/sim-timing';
import { isAppOnly } from '@/core/test-sink';
import { getCatalogue } from '@/data/catalogue';
import { OBJECT_ICONS, PARCEL_ICON } from '@/data/icons';
import { shapesFor, SHAPE_DIVISOR } from '@/data/shapes';
import { formatMoney, type Locale } from '@/i18n';
import { DEFAULT_SIM_SETTINGS, type SimSettings } from '@/store/sim-stats';
import ObjectIcon from './ObjectIcon';

/**
 * The home page's floor: the editor's grid, and pieces on it a visitor can pick
 * up and put down elsewhere, as in the editor. Every belt piece is its own
 * object, and the parcels on them run on the editor's preview engine, so a
 * moved piece changes where they go exactly as it would there. Nothing is saved;
 * a reload puts everything back.
 */

/** One grid cell on the home page: the editor's at half zoom, so belts read as many small pieces. */
export const CELL = 16;

interface Cell { x: number; y: number }

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
};

/**
 * Pointer dragging by whole cells. `at` is in cells. Pieces carry
 * `touch-pan-y`: on a touch screen a vertical swipe still scrolls the page,
 * the only way to move through it, so a finger drags pieces sideways.
 */
function useCellDrag(at: Cell, moveTo: (at: Cell) => void) {
  const [held, setHeld] = useState(false);
  const start = useRef<({ px: number; py: number } & Cell) | null>(null);
  const release = () => {
    start.current = null;
    setHeld(false);
  };
  return {
    held,
    handlers: {
      onPointerDown(e: PointerEvent<HTMLElement>) {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        start.current = { px: e.clientX, py: e.clientY, ...at };
        setHeld(true);
      },
      onPointerMove(e: PointerEvent<HTMLElement>) {
        const from = start.current;
        if (!from) return;
        const x = from.x + Math.round((e.clientX - from.px) / CELL);
        const y = from.y + Math.round((e.clientY - from.py) / CELL);
        if (x !== at.x || y !== at.y) moveTo({ x, y });
      },
      onPointerUp: release,
      onPointerCancel: release,
    },
  };
}

/**
 * A piece that moves by whole cells: dragged with the pointer, or with the
 * arrow keys once focused.
 */
export function Movable(
  { label, className = '', children }: { label: string; className?: string; children: ReactNode },
) {
  const [at, setAt] = useState<Cell>({ x: 0, y: 0 });
  const { held, handlers } = useCellDrag(at, setAt);
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = ARROWS[e.key];
    if (!step) return;
    e.preventDefault();
    setAt(({ x, y }) => ({ x: x + step[0], y: y + step[1] }));
  };

  return (
    <div
      tabIndex={0}
      role="group"
      aria-roledescription="movable"
      aria-label={label}
      {...handlers}
      onKeyDown={key}
      style={{ transform: `translate(${at.x * CELL}px, ${at.y * CELL}px)` }}
      className={`relative touch-pan-y select-none outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${held ? 'z-20 cursor-grabbing' : 'z-10 cursor-grab'} ${className}`}
    >
      {children}
    </div>
  );
}

/* ---------- Belts ---------- */

const STRAIGHT = 'BP_ConveyorBelt_Straight_Tier1';
const SPLITTER = 'BP_ConveyorBelt_Splitter';
/** Where the branch leaves the belt: three cells left of the middle, nearer the headline. */
const BRANCH_CELLS = 3;
const BRANCH_AT = `calc(50% - ${BRANCH_CELLS * CELL}px)`;
/** Game seconds per step of the preview engine, as in the editor. */
const TICK_SECONDS = 0.25;
/** The editor's ×4 playback: a tier 1 belt takes 2 s a cell, slow to watch on a page. */
const PACE = 4;
/** Small trucks every 10 s, unloaded at a tier 1 belt's pace: bursts of three parcels. */
const SETTINGS: SimSettings = { ...DEFAULT_SIM_SETTINGS, sizeLevel: 0, bayLevel: 1 };
/** The parcel picture (14 × 16) brought down to sit inside one cell. */
const PARCEL = { w: 10, h: 11 };

/** Where the first piece of a run along `length` starts, so pieces sit on the floor grid. */
const firstCell = (length: number) => ((((length / 2) % CELL) + CELL) % CELL) - CELL;

/**
 * One cell of belt as a CSS background. `turn` is in degrees: the artwork
 * runs north.
 */
function tileImage(id: string, locale: Locale, turn: number): string | undefined {
  const shapes = shapesFor(id, { locale });
  if (!shapes) return undefined;
  const d = SHAPE_DIVISOR;
  const body = shapes.map((s) => {
    if (s.kind === 'rect') return `<rect x="${s.x * d}" y="${s.y * d}" width="${s.w * d}" height="${s.h * d}" fill="${s.fill}"/>`;
    if ('fill' in s) return `<path d="${s.d}" fill="${s.fill}"/>`;
    return `<path d="${s.d}" stroke="${s.stroke}" stroke-width="${s.strokeWidth}" stroke-linecap="${s.cap ?? 'butt'}" fill="none"/>`;
  }).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${d} ${d}"><g transform="rotate(${turn} ${d / 2} ${d / 2})">${body}</g></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/** The belt under the hero (with the splitter), the branch it feeds, and the belt lower down. */
type LineName = 'main' | 'branch' | 'lower';

/**
 * A run of pieces as a line reports it: how many, the splitter's place, the
 * pieces moved by hand, and where its first piece is on the page, in pixels.
 */
interface LineShape { count: number; splitAt: number; moved: Readonly<Record<number, Cell>>; at: { x: number; y: number } }

/** Two places on the page as the same spot, give or take rounding. */
const samePlace = (a: LineShape['at'], b: LineShape['at']) => Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1;

const STILL: Cell = { x: 0, y: 0 };

/**
 * Every belt of the page as one layout, run on the editor's own preview
 * engine (see homeSimContext): each straight belt has its delivery door at
 * the left edge of the window and its export door at the right, and the
 * branch climbs from the main belt's smart splitter to an export door at the
 * top. Pieces are on the page's own grid, in cells from the main belt's first
 * piece, so a piece carried from one belt into a gap in another joins it, as
 * it would in the editor. Each line reports its pieces here and is told when
 * parcels move.
 */
export class BeltFloor {
  private lines: Partial<Record<LineName, LineShape>> = {};
  private context: SimContext | null = null;
  private listeners = new Set<() => void>();
  private frame = 0;
  private warmed = false;
  state: SimState = EMPTY_SIM;
  /** Game seconds the drawing is ahead of the last step, so parcels slide between steps. */
  lead = 0;

  setLine(name: LineName, shape: LineShape | undefined): void {
    // A resized window lays a different belt, not an edit: parcels left on the
    // old cells would float off it, so the floor starts again, warmed up.
    // A line coming or going, or moved by the page's layout, does the same.
    const before = this.lines[name];
    if (!before || !shape || before.count !== shape.count || before.splitAt !== shape.splitAt || !samePlace(before.at, shape.at)) {
      this.state = EMPTY_SIM;
      this.warmed = false;
    }
    if (shape) this.lines[name] = shape;
    else delete this.lines[name];
    this.context = this.build();
    // A moved piece changes the way on for the parcels already out, as in the editor.
    if (this.context) this.state = rerouteSim(this.state, this.context);
    // Edits keep the parcels going, as in the editor; only the first layout warms up.
    // Run long enough for the first parcels to reach the far end, so the belts
    // are busy edge to edge when the page opens, whatever the window's width.
    if (this.context && !this.warmed && this.context.sources.length > 0) {
      this.warmed = true;
      const cells = Object.values(this.lines).reduce((sum, line) => sum + line.count, 0);
      const seconds = cells * secondsPerCell(STRAIGHT, 1) + 20;
      for (let t = 0; t < seconds; t += TICK_SECONDS) this.state = stepSim(this.state, this.context, TICK_SECONDS);
    }
    this.notify();
  }

  /** Runs the belts while anyone is watching. */
  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    if (this.listeners.size === 1) this.start();
    return () => {
      this.listeners.delete(listener);
      if (this.listeners.size === 0) cancelAnimationFrame(this.frame);
    };
  }

  /** The cell of a line's first piece. */
  origin(name: LineName): Cell {
    const line = this.lines[name];
    const anchor = (this.lines.main ?? line)?.at;
    if (!line || !anchor) return STILL;
    // Measured from another line, so both round the same way whatever the grid's phase.
    return { x: Math.round((line.at.x - anchor.x) / CELL), y: Math.round((line.at.y - anchor.y) / CELL) };
  }

  private build(): SimContext | null {
    const pieces: HomePiece[] = [];
    const doors: HomeDoor[] = [];
    for (const name of ['main', 'lower'] as const) {
      const line = this.lines[name];
      if (!line) continue;
      const o = this.origin(name);
      for (let k = 0; k < line.count; k++) {
        const by = line.moved[k] ?? STILL;
        // Turned with the run, the splitter takes parcels in from the left; its
        // upper arm feeds the branch (see smartSplitter in src/data/ports.ts).
        pieces.push({ id: `${name}:${k}`, objectId: k === line.splitAt ? SPLITTER : STRAIGHT, cell: { x: o.x + k + by.x, y: o.y + by.y }, rotation: 90 });
      }
      doors.push(
        { id: `${name}-in`, cell: o, side: 'W', kind: 'delivery' },
        { id: `${name}-out`, cell: { x: o.x + line.count - 1, y: o.y }, side: 'E', kind: 'export' },
      );
    }
    const branch = this.lines.branch;
    if (branch && (this.lines.main?.splitAt ?? -1) >= 0) {
      const o = this.origin('branch');
      for (let j = 0; j < branch.count; j++) {
        const by = branch.moved[j] ?? STILL;
        pieces.push({ id: `branch:${j}`, objectId: STRAIGHT, cell: { x: o.x + by.x, y: o.y - j + by.y }, rotation: 0 });
      }
      doors.push({ id: 'branch-out', cell: { x: o.x, y: o.y - branch.count + 1 }, side: 'S', kind: 'export' });
    }
    return doors.length > 0 ? homeSimContext(pieces, doors, SETTINGS) : null;
  }

  private notify(): void {
    for (const listener of this.listeners) listener();
  }

  /** The editor's clock (see GridCanvas): fixed steps, the remainder kept as `lead`. */
  private start(): void {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let last = performance.now();
    let waiting = 0;
    const tick = (now: number) => {
      waiting += Math.min(0.1, (now - last) / 1000) * PACE;
      last = now;
      let steps = 0;
      while (waiting >= TICK_SECONDS && steps < 32) {
        waiting -= TICK_SECONDS;
        steps++;
        if (this.context) this.state = stepSim(this.state, this.context, TICK_SECONDS);
      }
      if (waiting >= TICK_SECONDS) waiting = 0;
      this.lead = waiting;
      this.notify();
      this.frame = requestAnimationFrame(tick);
    };
    this.frame = requestAnimationFrame(tick);
  }
}

/** A belt piece: its own object, dragged on its own. */
const Tile = memo(function Tile(
  { left, top, image, at, index, onMove }: {
    left: number; top: number; image: string | undefined; at: Cell; index: number;
    onMove: (index: number, at: Cell) => void;
  },
) {
  const { held, handlers } = useCellDrag(at, (to) => onMove(index, to));
  return (
    <div
      aria-hidden
      {...handlers}
      className={`absolute h-4 w-4 touch-pan-y select-none ${held ? 'z-20 cursor-grabbing' : 'z-10 cursor-grab'}`}
      style={{
        left,
        top,
        transform: `translate(${at.x * CELL}px, ${at.y * CELL}px)`,
        backgroundImage: image,
        backgroundSize: '100% 100%',
      }}
    />
  );
});

/** The size of an element, kept current. */
function useSize(ref: RefObject<HTMLElement | null>) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const watcher = new ResizeObserver(measure);
    watcher.observe(el);
    return () => watcher.disconnect();
  }, [ref]);
  return size;
}

/**
 * A straight run of belt pieces filling its box, east along the width (the
 * belts) or north up the height (the branch), and the parcels on it.
 */
function Line(
  { name, locale, floor, split = false }: { name: LineName; locale: Locale; floor: BeltFloor; split?: boolean },
) {
  const box = useRef<HTMLDivElement>(null);
  const { w, h } = useSize(box);
  const across = name !== 'branch';
  const length = across ? w : h;

  const start = across ? firstCell(length) : 0;
  const count = length === 0 ? 0 : across ? Math.ceil((length - start) / CELL) : Math.ceil(length / CELL); // the top piece tucks under the header
  const splitAt = split && count > 0 ? Math.round((length / 2 - BRANCH_CELLS * CELL - start) / CELL) : -1;

  const [moved, setMoved] = useState<Record<number, Cell>>({});
  const [onMove] = useState(() => (index: number, at: Cell) => setMoved((m) => ({ ...m, [index]: at })));

  /** Where the box is on the page: the content above it can still grow (fonts, snapping). */
  const [page, setPage] = useState<LineShape['at'] | null>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      const next = { x: r.left + window.scrollX, y: r.top + window.scrollY };
      setPage((was) => (was && samePlace(was, next) ? was : next));
    };
    measure();
    const watcher = new ResizeObserver(measure);
    watcher.observe(document.body);
    return () => watcher.disconnect();
  }, []);

  /** The first piece in this box's pixels. */
  const first = across ? { left: start, top: 0 } : { left: 0, top: length - CELL };

  useEffect(() => {
    floor.setLine(name, count === 0 || !page ? undefined : {
      count, splitAt, moved, at: { x: page.x + first.left, y: page.y + first.top },
    });
  }, [floor, name, count, splitAt, moved, page, first.left, first.top]);
  useEffect(() => () => floor.setLine(name, undefined), [floor, name]);

  const [view, setView] = useState({ state: floor.state, lead: floor.lead });
  useEffect(() => floor.subscribe(() => setView({ state: floor.state, lead: floor.lead })), [floor]);

  /** A cell of the floor in this box's pixels. */
  const origin = floor.origin(name);
  const place = (c: Cell) => ({ left: first.left + (c.x - origin.x) * CELL, top: first.top + (c.y - origin.y) * CELL });

  // Each line draws the parcels standing on its own pieces and doors; a parcel
  // slides from where it was, as in the editor (see parcelsNow in GridCanvas).
  const { state, lead } = view;
  const parcels = state.parcels.flatMap((p) => {
    const to = p.cells[p.index]!;
    // Its own pieces wherever they were carried, and its own doors.
    if (!to.node.startsWith(`${name}:`) && !to.node.startsWith(`door:${name}-`)) return [];
    const from = p.cells[p.from] ?? to;
    const into = p.from === p.index || p.moveFor <= 0
      ? 1
      : Math.min(1, Math.max(0, (state.now + lead - p.movedAt) / p.moveFor));
    return [place({ x: from.x + (to.x - from.x) * into, y: from.y + (to.y - from.y) * into })];
  });

  const straight = tileImage(STRAIGHT, locale, across ? 90 : 0);
  const splitter = splitAt >= 0 ? tileImage(SPLITTER, locale, 90) : undefined;

  return (
    <div ref={box} className="absolute inset-0">
      {/* Until the box is measured (the server's page, before the script runs), the line is drawn
          as a repeated piece on the same grid lines, so it is there from the first paint. */}
      {count === 0 && (
        <div
          aria-hidden
          className="absolute inset-0"
          style={{
            backgroundImage: straight,
            backgroundSize: `${CELL}px ${CELL}px`,
            backgroundRepeat: across ? 'repeat-x' : 'repeat-y',
            // As the floor's grid (FloorPage): edges on the middle's line; the branch rises from the bottom.
            backgroundPosition: across ? `calc(50% - ${CELL / 2}px) 0` : '0 100%',
          }}
        >
          {split && (
            <div
              className="absolute top-0 h-4 w-4"
              style={{ left: BRANCH_AT, backgroundImage: tileImage(SPLITTER, locale, 90), backgroundSize: '100% 100%' }}
            />
          )}
        </div>
      )}
      {Array.from({ length: count }, (_, k) => (
        <Tile
          key={k}
          index={k}
          left={across ? start + k * CELL : 0}
          top={across ? 0 : length - (k + 1) * CELL}
          image={k === splitAt ? splitter : straight}
          at={moved[k] ?? STILL}
          onMove={onMove}
        />
      ))}
      {parcels.map((at, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={i}
          src={PARCEL_ICON}
          alt=""
          aria-hidden
          width={PARCEL.w}
          height={PARCEL.h}
          draggable={false}
          className="pointer-events-none absolute z-30"
          style={{ left: at.left + (CELL - PARCEL.w) / 2, top: at.top + (CELL - PARCEL.h) / 2 }}
        />
      ))}
    </div>
  );
}

/**
 * A belt from one edge of the window to the other, parcels riding east from a
 * delivery door. The `main` belt has the smart splitter that feeds the Branch;
 * a `lower` one runs straight. Belts sharing a `floor` are one layout.
 */
export function Belt({ locale, floor, name = 'main' }: { locale: Locale; floor?: BeltFloor; name?: 'main' | 'lower' }) {
  const [own] = useState(() => new BeltFloor());
  return (
    <div className="relative left-1/2 my-8 h-4 w-screen -translate-x-1/2">
      <Line name={name} locale={locale} floor={floor ?? own} split={!!floor && name === 'main'} />
    </div>
  );
}

/**
 * The belt climbing from the splitter up between the headline and the
 * machines. Placed in a `relative` parent; it runs down to the belt below.
 */
export function Branch({ locale, floor }: { locale: Locale; floor: BeltFloor }) {
  return (
    <div className="absolute top-0 hidden w-4 md:block" style={{ left: BRANCH_AT, bottom: -2 * CELL }}>
      <Line name="branch" locale={locale} floor={floor} />
    </div>
  );
}

/** An object at four cells a side, with its name and in-game price (none for the app's own tile). */
export function Machine({ id, locale, hint }: { id: string; locale: Locale; hint: string }) {
  const entry = getCatalogue().get(id);
  const shapes = shapesFor(id, { locale });
  if (!entry || !shapes) return null;
  const name = entry.displayName[locale];
  const price = isAppOnly(id) ? null : `$${formatMoney(entry.price ?? 0, locale)}`;
  // A long piece stands upright with its label under it; a one-cell piece has it beside.
  const tall = entry.footprint.h > 1;
  return (
    <Movable label={`${name}${price === null ? '' : `, ${price}`}. ${hint}`} className={`flex gap-4 ${tall ? 'flex-col' : 'items-start'}`}>
      <span className="shrink-0" style={{ width: entry.footprint.w * 4 * CELL, height: entry.footprint.h * 4 * CELL }}>
        <ObjectIcon
          shapes={shapes}
          divisor={SHAPE_DIVISOR}
          footprint={entry.footprint}
          iconPath={OBJECT_ICONS[id]}
          className="block h-full w-full"
        />
      </span>
      <span className={`text-sm leading-tight ${tall ? 'max-w-24' : 'max-w-32 pt-1'}`}>
        <span className="block text-[var(--text-strong)]">{name}</span>
        {price !== null && <span className="block font-mono text-[var(--text-faint)] tabular-nums">{price}</span>}
      </span>
    </Movable>
  );
}
