import type { SimContext } from '@/core/live-sim';
import { simContextOf, simLayoutOf } from '@/core/sim-context';
import type { Cell, Door, Plan, Rotation, Side } from '@/core/types';
import { getCatalogue } from '@/data/catalogue';
import type { SimSettings } from '@/store/sim-stats';

/**
 * The home page's belts as a real layout, so its parcels run on the editor's
 * own preview engine (see simContextOf): one delivery door feeding the belt,
 * export doors where it leaves the page. Each piece is its own placement, so
 * a visitor moving one changes the layout as in the editor.
 */

export interface HomePiece { id: string; objectId: string; cell: Cell; rotation: Rotation }
export interface HomeDoor { id: string; cell: Cell; side: Side; kind: 'delivery' | 'export' }

/**
 * The preview engine's view of these pieces and doors. Two pieces dropped on
 * one cell would both claim it: the first keeps it, as the editor refuses the
 * second.
 */
export function homeSimContext(
  pieces: readonly HomePiece[],
  homeDoors: readonly HomeDoor[],
  settings: SimSettings,
): SimContext {
  const taken = new Set<string>();
  const placements = pieces.filter(({ cell }) => {
    const key = `${cell.x},${cell.y}`;
    if (taken.has(key)) return false;
    taken.add(key);
    return true;
  }).map((piece) => ({ ...piece, warehouse: 'main' as const, floor: 0, tier: 1 }));
  const plan: Plan = { gameVersion: 'home', warehouse: 'main', placements };
  const doors: Door[] = homeDoors.map((door) => ({ ...door, warehouse: 'main', floor: 0 }));
  // No pausers on the home page: nothing ever holds parcels back.
  return simContextOf(simLayoutOf(plan, getCatalogue(), doors), plan, doors, settings, () => false);
}
