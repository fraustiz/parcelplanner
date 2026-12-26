import type { CatalogEntry } from '@/core/types';
import { TEST_SINK } from '@/core/test-sink';
import { zoneSize } from '@/core/zone';
import generated from './generated/catalogue.json';
import { PORTS } from './ports';

let cache: Map<string, CatalogEntry> | null = null;

/**
 * The entry for a reserved zone of the size its id names. Cached, so the same id always
 * returns the same object and memos keyed on it stay stable.
 */
const zones = new Map<string, CatalogEntry>();
function zoneEntry(id: string): CatalogEntry | undefined {
  const known = zones.get(id);
  if (known) return known;
  const footprint = zoneSize(id);
  if (!footprint) return undefined;
  const entry: CatalogEntry = {
    id,
    displayName: { en: 'Reserved area', fr: 'Zone réservée', de: 'Reservierter Bereich' },
    category: 'zone',
    footprint,
    // Free, not unpriced: a null would raise the "some prices are missing" warning.
    price: 0,
    upgradePrice: null,
    maxTier: 1,
    ports: [],
  };
  zones.set(id, entry);
  return entry;
}

/** The app's own test tile (see src/core/test-sink.ts), which the palette lists by itself. */
export const TEST_SINK_ENTRY: CatalogEntry = {
  id: TEST_SINK,
  displayName: { en: 'Parcel Remover', fr: 'Destructeur de colis', de: 'Paketvernichter' },
  category: 'test',
  footprint: { w: 1, h: 1 },
  // Free, not unpriced, like a zone.
  price: 0,
  upgradePrice: null,
  maxTier: 1,
  ports: PORTS[TEST_SINK]!,
};

/**
 * The game's objects, which also answers for what this app adds: any reserved zone (its size is in
 * its id, see src/core/zone.ts) and the test tile. `get` and `has` know those; iteration does not,
 * so lists and counts see only game objects.
 */
class Catalogue extends Map<string, CatalogEntry> {
  override get(id: string): CatalogEntry | undefined {
    return super.get(id) ?? (id === TEST_SINK ? TEST_SINK_ENTRY : zoneEntry(id));
  }

  override has(id: string): boolean {
    return super.has(id) || id === TEST_SINK || zoneSize(id) !== null;
  }
}

/** The catalogue, with hand-authored ports merged in. Memoised. */
export function getCatalogue(): Map<string, CatalogEntry> {
  if (cache) return cache;
  const map = new Catalogue();
  for (const raw of generated as (Omit<CatalogEntry, 'displayName'> & { displayName: { en: string; fr: string } })[]) {
    // German keeps the English names until the game's own German names are extracted.
    map.set(raw.id, { ...raw, displayName: { ...raw.displayName, de: raw.displayName.en }, ports: PORTS[raw.id] ?? [] });
  }
  cache = map;
  return map;
}
