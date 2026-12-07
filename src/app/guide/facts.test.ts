import { describe, expect, it } from 'vitest';
import { guideFacts } from './facts';

describe('guideFacts', () => {
  const f = guideFacts();

  it('reads the warehouse sizes from the geometry tables', () => {
    expect(f.main).toMatchObject({ w: 50, h: 40, cells: 1600, startingCells: 200, tiers: 14, tierSize: '10×10' });
    expect(f.second).toMatchObject({ ground: { w: 70, h: 60 }, upper: { w: 70, h: 30 }, price: 500000, tier: 15 });
  });

  it('totals the expansions, leaving the building out of the second warehouse total', () => {
    expect(f.mainTiers[0]).toEqual({ tier: 1, price: 700 });
    expect(f.mainExpansionTotal).toBe(37100);
    expect(f.secondTiers.map((t) => t.tier)).toEqual([16, 17, 18]);
    expect(f.secondExpansionTotal).toBe(16500);
  });

  it('lists every priced object once, cheapest first in each group', () => {
    const all = Object.values(f.objects).flat();
    expect(all.length).toBe(29);
    expect(new Set(all.map((o) => o.name)).size).toBe(all.length);
    for (const group of Object.values(f.objects)) {
      expect(group.map((o) => o.price)).toEqual([...group.map((o) => o.price)].sort((a, b) => a - b));
    }
  });

  it('prices a fully upgraded object with doubling steps, and marks what cannot be upgraded', () => {
    const scanner = f.objects.scanner.find((o) => o.name === 'Scanner Conveyor (Weight)')!;
    // 1500 base, then 5000 and 10000.
    expect(scanner.maxed).toBe(16500);
    const rack = f.objects.storage.find((o) => o.name === 'Storage Rack (Large)')!;
    expect(rack).toMatchObject({ maxed: null, capacity: 16 });
    expect(f.scannerInBelts).toBe(15);
  });
});
