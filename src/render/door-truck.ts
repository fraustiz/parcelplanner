import type { Side } from '@/core/types';

/**
 * The experimental look of a door: a truck seen from above, backed up to the wall. The trailer
 * and its logos stay inside the plain square, so clicks land where they did. Only the bonnet
 * goes further, by one cell: an exported image leaves 4 around the building, a link's card 5.
 *
 * Paths are in cells, x along the wall and y away from it, in a bay 3 wide. They are constants
 * drawn under a transform because the canvas keeps every distinct path string (path-cache.ts).
 */

export interface Rect { x: number; y: number; w: number; h: number }

/** A box with corners rounded by `r`. */
function box(x: number, y: number, w: number, h: number, r: number): string {
  const [x2, y2] = [x + w, y + h];
  return `M${x + r} ${y}L${x2 - r} ${y}Q${x2} ${y} ${x2} ${y + r}L${x2} ${y2 - r}Q${x2} ${y2} ${x2 - r} ${y2}`
    + `L${x + r} ${y2}Q${x} ${y2} ${x} ${y2 - r}L${x} ${y + r}Q${x} ${y} ${x + r} ${y}Z`;
}

/** The same box on both sides of the truck. */
const pair = (x: number, y: number, w: number, h: number, r: number): string =>
  box(x, y, w, h, r) + box(3 - x - w, y, w, h, r);

/** Drawn first: wheels, mirrors and chassis all run under the bodywork, so none looks loose. */
export const TRUCK_UNDER = pair(0.33, 0.3, 0.4, 0.42, 0.08) + pair(0.33, 0.82, 0.4, 0.42, 0.08)
  + pair(0.65, 3.36, 0.4, 0.42, 0.08) + pair(0.4, 3, 0.4, 0.14, 0.05) + box(1.05, 2.3, 0.9, 0.4, 0.05);

/** Cab and bonnet in one outline. */
export const TRUCK_CAB = 'M0.72 2.55L2.28 2.55Q2.4 2.55 2.4 2.67L2.4 3.1Q2.4 3.24 2.28 3.28L2.2 3.32'
  + 'L2.16 3.76Q2.13 3.96 1.93 3.96L1.07 3.96Q0.87 3.96 0.84 3.76L0.8 3.32L0.72 3.28Q0.6 3.24 0.6 3.1'
  + 'L0.6 2.67Q0.6 2.55 0.72 2.55Z';

export const TRUCK_WINDSCREEN = 'M0.74 2.94Q1.5 2.86 2.26 2.94L2.12 3.26Q1.5 3.34 0.88 3.26Z';

export const TRUCK_LIGHTS = pair(0.94, 3.78, 0.28, 0.1, 0.04);

/** Sizes in cells: how much of the bay the trailer covers. */
const TRAILER_WIDTH = 2.1;
const TRAILER_DEPTH = 2.45;
const TRAILER_INSET = (3 - TRAILER_WIDTH) / 2;

/** Where a truck stands, in screen pixels, for a door in the wall facing `side`. */
export interface TruckPlace {
  /** The canvas origin and rotation that the paths above are drawn under. */
  origin: { x: number; y: number };
  turn: number;
  /** The box, painted in the door's colour. Its open rear is the door's own opening. */
  trailer: Rect;
  /** Where the cargo logos or the flag go: the trailer's roof, past the opening. */
  roof: Rect;
  /** Whose top right corner takes the pick chip, clear of the logos: beside the opening when the
   * logos are stacked, on the roof when they are side by side. */
  chip: Rect;
}

/** Places the truck in `bay`; `size` is one cell in pixels. */
export function placeTruck(bay: Rect, size: number, side: Side): TruckPlace {
  const right = bay.x + bay.w;
  const bottom = bay.y + bay.h;
  /** The part of the trailer between two distances from the wall. */
  const strip = (from: number, to: number): Rect => {
    const [start, depth] = [from * size, (to - from) * size];
    const [inset, width] = [TRAILER_INSET * size, TRAILER_WIDTH * size];
    switch (side) {
      case 'N': return { x: bay.x + inset, y: bay.y + start, w: width, h: depth };
      case 'S': return { x: bay.x + inset, y: bottom - start - depth, w: width, h: depth };
      case 'E': return { x: bay.x + start, y: bay.y + inset, w: depth, h: width };
      case 'W': return { x: right - start - depth, y: bay.y + inset, w: depth, h: width };
    }
  };
  const [origin, turn] = {
    N: [{ x: bay.x, y: bay.y }, 0] as const,
    S: [{ x: right, y: bottom }, Math.PI] as const,
    E: [{ x: bay.x, y: bottom }, -Math.PI / 2] as const,
    W: [{ x: right, y: bay.y }, Math.PI / 2] as const,
  }[side];
  const roof = strip(1, TRAILER_DEPTH);
  const chip = side === 'E' || side === 'W' ? strip(0, 1) : roof;
  return { origin, turn, trailer: strip(0, TRAILER_DEPTH), roof, chip };
}
