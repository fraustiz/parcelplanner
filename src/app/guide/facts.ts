import { tierPrice } from '@/core/cost';
import type { CatalogEntry } from '@/core/types';
import { getCatalogue } from '@/data/catalogue';
import { STORAGE_CAPACITY } from '@/data/storage';
import { STARTING_BLOCKS, WAREHOUSE_TIERS } from '@/data/warehouse-tiers';
import { WAREHOUSES, type Block } from '@/data/warehouses';

/**
 * The figures the layout guide quotes, read from the same tables as the
 * editor. Nothing is typed into the page by hand, so a game patch that changes
 * a price or a size changes the guide on the next build.
 */

const area = (blocks: readonly Block[]): number =>
  blocks.reduce((sum, b) => sum + b.w * b.h, 0);

/** Width and depth of the rectangle around a floor's blocks. */
function bounds(blocks: readonly Block[]): { w: number; h: number } {
  const w = Math.max(...blocks.map((b) => b.x + b.w)) - Math.min(...blocks.map((b) => b.x));
  const h = Math.max(...blocks.map((b) => b.y + b.h)) - Math.min(...blocks.map((b) => b.y));
  return { w, h };
}

export interface GuideObject {
  /** Catalogue id, for the name in the reader's language. */
  id: string;
  /** English name, as the server renders the page. */
  name: string;
  footprint: string;
  price: number;
  /** Price with every upgrade bought, or null when it cannot be upgraded. */
  maxed: number | null;
  /** Parcels held, racks only. */
  capacity: number | null;
}

export interface GuideFacts {
  main: { w: number; h: number; cells: number; startingCells: number; tiers: number; tierSize: string };
  second: { ground: { w: number; h: number }; upper: { w: number; h: number }; price: number; tier: number };
  /** How many straight conveyors one criteria scanner costs, rounded down. */
  scannerInBelts: number;
  mainTiers: { tier: number; price: number }[];
  secondTiers: { tier: number; price: number }[];
  mainExpansionTotal: number;
  secondExpansionTotal: number;
  /** Cheapest first within each group. */
  objects: Record<'conveyor' | 'router' | 'scanner' | 'storage', GuideObject[]>;
}

function describeObject(entry: CatalogEntry): GuideObject {
  const price = tierPrice(entry, 1);
  const maxed = entry.maxTier > 1 && entry.upgradePrice ? tierPrice(entry, entry.maxTier) : null;
  return {
    id: entry.id,
    name: entry.displayName.en,
    footprint: `${entry.footprint.w}×${entry.footprint.h}`,
    price,
    maxed,
    capacity: STORAGE_CAPACITY[entry.id] ?? null,
  };
}

export function guideFacts(): GuideFacts {
  const mainFloor = WAREHOUSES.main[0]!;
  const [ground, upper] = WAREHOUSES.second;
  const mainTiers = WAREHOUSE_TIERS.filter((t) => t.warehouse === 'main');
  const building = WAREHOUSE_TIERS.find((t) => t.buysTheBuilding)!;
  const secondTiers = WAREHOUSE_TIERS.filter((t) => t.warehouse === 'second' && !t.buysTheBuilding);
  const firstTile = mainTiers[0]!.blocks[0]![0]!;

  const objects: GuideFacts['objects'] = { conveyor: [], router: [], scanner: [], storage: [] };
  for (const entry of getCatalogue().values()) {
    const group = objects[entry.category as keyof GuideFacts['objects']];
    if (group && entry.price !== null) group.push(describeObject(entry));
  }
  for (const group of Object.values(objects)) group.sort((a, b) => a.price - b.price);

  return {
    main: {
      ...bounds(mainFloor),
      cells: area(mainFloor),
      startingCells: area(STARTING_BLOCKS.main[0]!),
      tiers: mainTiers.length,
      tierSize: `${firstTile.w}×${firstTile.h}`,
    },
    second: { ground: bounds(ground!), upper: bounds(upper!), price: building.price, tier: building.tier },
    scannerInBelts: Math.floor(
      getCatalogue().get('BP_ConveyorBelt_CriteriaScanner_Weight')!.price!
        / getCatalogue().get('BP_ConveyorBelt_Straight_Tier1')!.price!,
    ),
    mainTiers: mainTiers.map(({ tier, price }) => ({ tier, price })),
    secondTiers: secondTiers.map(({ tier, price }) => ({ tier, price })),
    mainExpansionTotal: mainTiers.reduce((sum, t) => sum + t.price, 0),
    secondExpansionTotal: secondTiers.reduce((sum, t) => sum + t.price, 0),
    objects,
  };
}
