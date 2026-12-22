import type { Side } from '@/core/types';

/**
 * The experimental look of a door: a truck seen from above, backed up to the wall. The trailer
 * covers the depth of the plain square, so logos and clicks stay where they were. Only the cab
 * goes further, by one cell: an exported image leaves 4 around the building, a link's card 5.
 */

export interface Rect { x: number; y: number; w: number; h: number }

export interface Truck {
  /** Drawn first: they stick out from under the trailer. */
  wheels: Rect[];
  /** The box, painted in the door's colour. Its open rear is the door's own opening. */
  trailer: Rect;
  /** The coupling between the trailer and the cab. */
  hitch: Rect;
  cab: Rect;
  mirrors: Rect[];
  windscreen: Rect;
  /** Where the cargo logos or the flag go: the trailer's roof, past the opening. */
  roof: Rect;
}

/** Sizes in cells. The bay is 3 wide (along the wall) and 3 deep (away from it). */
const TRAILER_WIDTH = 2.4;
const TRAILER_DEPTH = 3;
const TRAILER_INSET = (3 - TRAILER_WIDTH) / 2;

/** Places the truck in `bay` for a door in the wall facing `side`; `size` is one cell in pixels. */
export function doorTruck(bay: Rect, size: number, side: Side): Truck {
  /** `along` the wall and `out` from it, both from the bay's corner at the wall. */
  const at = (along: number, out: number, width: number, depth: number): Rect => {
    const [a, o, w, d] = [along * size, out * size, width * size, depth * size];
    switch (side) {
      case 'N': return { x: bay.x + a, y: bay.y + o, w, h: d };
      case 'S': return { x: bay.x + a, y: bay.y + bay.h - o - d, w, h: d };
      case 'E': return { x: bay.x + o, y: bay.y + a, w: d, h: w };
      case 'W': return { x: bay.x + bay.w - o - d, y: bay.y + a, w: d, h: w };
    }
  };
  const bothSides = (out: number, width: number, depth: number, inset: number): Rect[] =>
    [at(inset, out, width, depth), at(3 - inset - width, out, width, depth)];
  return {
    wheels: [
      ...bothSides(0.4, 0.3, 0.45, 0.15), ...bothSides(0.95, 0.3, 0.45, 0.15),
      ...bothSides(3.3, 0.3, 0.4, 0.35),
    ],
    trailer: at(TRAILER_INSET, 0, TRAILER_WIDTH, TRAILER_DEPTH),
    hitch: at(1, TRAILER_DEPTH, 1, 0.2),
    cab: at(0.5, 3.12, 2, 0.85),
    mirrors: bothSides(3.74, 0.2, 0.1, 0.3),
    windscreen: at(0.68, 3.66, 1.64, 0.2),
    roof: at(TRAILER_INSET, 1, TRAILER_WIDTH, TRAILER_DEPTH - 1),
  };
}
