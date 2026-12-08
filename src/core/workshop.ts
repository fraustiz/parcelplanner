import type { WarehouseGeometry } from './grid';
import type { Door, Plan, Side, WorkshopDoor, WorkshopShape } from './types';

/**
 * The workshop, shaped like the game's sandbox custom warehouse (December 2026 update): the
 * player picks its length and width, from 10 x 10 to 80 x 80, and where its import and export
 * doors go. Its exports are sorted by country, as in the Regional Sorting Centre.
 *
 * Without `Plan.workshop` it stays the original bench, 60 x 60 with no doors, so plans and
 * links made before this keep their meaning.
 */

export const WORKSHOP_MIN_SIZE = 10;
export const WORKSHOP_MAX_SIZE = 80;
/** The bench's size before it could be changed (see WAREHOUSES in src/data/warehouses.ts). */
export const WORKSHOP_DEFAULT_SIZE = 60;

/**
 * Doors on one wall stand at least this many cells apart, centre to centre. A door's bay is
 * 3 cells wide (DOOR_BAY_SPAN in src/render/renderer.ts), so closer doors would overlap and a
 * click on a bay could not tell them apart.
 */
export const WORKSHOP_DOOR_SPACING = 3;

/** The walls in the order the UI offers them: top, right, bottom, left. */
export const WORKSHOP_WALLS: readonly Side[] = ['S', 'E', 'N', 'W'];

/** The workshop's size in `plan`, the original bench's when the player never set one. */
export function workshopSize(plan: Pick<Plan, 'workshop'>): { w: number; h: number } {
  return plan.workshop
    ? { w: plan.workshop.w, h: plan.workshop.h }
    : { w: WORKSHOP_DEFAULT_SIZE, h: WORKSHOP_DEFAULT_SIZE };
}

/** How many cells `side`'s wall has: the width for the top and bottom walls, else the height. */
export function wallLength(size: { w: number; h: number }, side: Side): number {
  return side === 'S' || side === 'N' ? size.w : size.h;
}

/** The cell inside the workshop that a door at `at` on `side` stands in. */
export function workshopDoorCell(size: { w: number; h: number }, side: Side, at: number): { x: number; y: number } {
  switch (side) {
    case 'S': return { x: at, y: 0 };
    case 'N': return { x: at, y: size.h - 1 };
    case 'W': return { x: 0, y: at };
    case 'E': return { x: size.w - 1, y: at };
  }
}

/** A workshop door's id, from its place: one door per wall cell, and stable across resizes. */
export const workshopDoorId = (door: Pick<WorkshopDoor, 'side' | 'at'>): string =>
  `workshop-${door.side}-${door.at}`;

export const isWorkshopDoorId = (id: string): boolean => id.startsWith('workshop-');

/**
 * The workshop's doors in the shape every reader of the game's doors takes (`DOORS` in
 * src/data/doors.ts), so the graph, the renderer and the simulator need nothing new.
 */
export function workshopDoors(plan: Pick<Plan, 'workshop'>): Door[] {
  const size = workshopSize(plan);
  return (plan.workshop?.doors ?? []).map((door) => ({
    id: workshopDoorId(door),
    warehouse: 'workshop',
    floor: 0,
    cell: workshopDoorCell(size, door.side, door.at),
    side: door.side,
    kind: door.kind,
  }));
}

/** `geometry` with the workshop at the size `plan` gives it. */
export function withWorkshop<G extends WarehouseGeometry>(geometry: G, plan: Pick<Plan, 'workshop'>): G {
  if (!plan.workshop) return geometry;
  const { w, h } = workshopSize(plan);
  return { ...geometry, workshop: [[{ x: 0, y: 0, w, h }]] };
}

/** Why `door` cannot go into `shape`, or null when it can. */
export function workshopDoorRefusal(
  shape: { w: number; h: number; doors?: readonly WorkshopDoor[] },
  door: Pick<WorkshopDoor, 'side' | 'at'>,
): 'outside' | 'crowded' | null {
  if (!Number.isInteger(door.at) || door.at < 0 || door.at >= wallLength(shape, door.side)) return 'outside';
  const crowded = (shape.doors ?? []).some((other) => {
    if (other.side === door.side) return Math.abs(other.at - door.at) < WORKSHOP_DOOR_SPACING;
    // A door on the next wall shares the corner cell.
    const a = workshopDoorCell(shape, door.side, door.at);
    const b = workshopDoorCell(shape, other.side, other.at);
    return a.x === b.x && a.y === b.y;
  });
  return crowded ? 'crowded' : null;
}

/** The doors of `doors` that still fit a workshop of `size`, the first kept where two clash. */
export function fittingDoors(size: { w: number; h: number }, doors: readonly WorkshopDoor[]): WorkshopDoor[] {
  const kept: WorkshopDoor[] = [];
  for (const door of doors) {
    if (workshopDoorRefusal({ ...size, doors: kept }, door) === null) kept.push(door);
  }
  return kept;
}

/** `value` clamped to a size the workshop can have. */
export const clampWorkshopSize = (value: number): number =>
  Math.min(WORKSHOP_MAX_SIZE, Math.max(WORKSHOP_MIN_SIZE, Math.round(value)));

const isSide = (v: unknown): v is Side => v === 'N' || v === 'E' || v === 'S' || v === 'W';
const isSize = (v: unknown): v is number =>
  Number.isInteger(v) && (v as number) >= WORKSHOP_MIN_SIZE && (v as number) <= WORKSHOP_MAX_SIZE;

/**
 * The workshop shape worth keeping from a file or a link, which strangers send: a size in range
 * and the doors that fit it. An impossible size drops the whole field (back to the bench);
 * a door that does not fit is dropped alone, as an unknown colour is.
 */
export function cleanWorkshop(value: unknown): WorkshopShape | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return undefined;
  const v = value as Record<string, unknown>;
  if (!isSize(v.w) || !isSize(v.h)) return undefined;
  const raw = Array.isArray(v.doors) ? v.doors : [];
  const doors = fittingDoors({ w: v.w, h: v.h }, raw.flatMap((d): WorkshopDoor[] => {
    if (typeof d !== 'object' || d === null) return [];
    const door = d as Record<string, unknown>;
    if (!isSide(door.side) || !Number.isInteger(door.at)) return [];
    if (door.kind !== 'delivery' && door.kind !== 'country-export') return [];
    return [{ side: door.side, at: door.at as number, kind: door.kind }];
  }));
  return { w: v.w, h: v.h, ...(doors.length > 0 ? { doors } : {}) };
}

/**
 * Whether `plan` shows the workshop as a bare bench, with no doors: a module laid out there always
 * has loose ends, so dead ends are not reported. With doors it is a warehouse like the game's.
 */
export const benchWithoutDoors = (plan: Pick<Plan, 'warehouse' | 'workshop'>): boolean =>
  plan.warehouse === 'workshop' && !plan.workshop?.doors?.length;
