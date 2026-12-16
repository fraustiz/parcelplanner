import { doorsOf } from '@/core/door-cargo';
import { isBuildable, type WarehouseGeometry } from '@/core/grid';
import type { Door, Plan, WarehouseId } from '@/core/types';
import { withWorkshop, workshopDoors } from '@/core/workshop';
import { DOORS } from './doors';
import { ownedGeometry, ownedTiersOf } from './warehouse-tiers';
import { WAREHOUSES } from './warehouses';

/**
 * The buildings as one plan has them: the game's fixed geometry and doors, plus the workshop at
 * the size and with the doors the player gave it (see src/core/workshop.ts). Every reader that
 * used WAREHOUSES or DOORS directly goes through these, or the workshop's own shape is lost.
 */

/** Every building's whole extent, for rulers, camera and drawing. */
export const planGeometry = (plan: Pick<Plan, 'workshop'>): WarehouseGeometry => withWorkshop(WAREHOUSES, plan);

/** The cells that can be built on: owned expansions, and the whole workshop. */
export const planUnlocked = (plan: Pick<Plan, 'workshop' | 'ownedTiers'>): WarehouseGeometry =>
  withWorkshop(ownedGeometry(ownedTiersOf(plan)), plan);

/** The game's doors and the workshop's, without the player's cargo settings. `DOORS` itself
 * when the workshop has none, so memoised work keyed on it holds. */
export function allDoors(plan: Pick<Plan, 'workshop'>): readonly Door[] {
  return plan.workshop?.doors?.length ? [...DOORS, ...workshopDoors(plan)] : DOORS;
}

/** Every door as `plan` has it: the workshop's included, cargo doors with the types set. */
export const planDoors = (plan: Pick<Plan, 'workshop' | 'doorCargo'>): readonly Door[] =>
  doorsOf(allDoors(plan), plan);

/**
 * The delivery doors of `warehouse` the plan's expansions have unlocked: a door counts once its
 * cell is owned. In the second warehouse that gives 1, 3, 5 then 6 doors for tiers 15 to 18.
 */
export function ownedDeliveryDoors(
  plan: Pick<Plan, 'workshop' | 'ownedTiers'>, warehouse: WarehouseId,
): Door[] {
  const unlocked = planUnlocked(plan);
  return allDoors(plan).filter((door) => door.warehouse === warehouse && door.kind === 'delivery'
    && isBuildable(warehouse, door.floor, door.cell, unlocked));
}
