import { describe, expect, it } from 'vitest';
import { ownedDeliveryDoors } from './plan-geometry';

const doorsAt = (warehouse: 'main' | 'second', ownedTiers?: number[]) =>
  ownedDeliveryDoors({ ...(ownedTiers ? { ownedTiers } : {}) }, warehouse).length;

describe('ownedDeliveryDoors', () => {
  it('opens the second warehouse doors expansion by expansion: 1, 3, 5, 6', () => {
    // Players count the same: one truck door with the building, then 3, 5 and 6.
    expect(doorsAt('second', [])).toBe(1);
    expect(doorsAt('second', [16])).toBe(3);
    expect(doorsAt('second', [16, 17])).toBe(5);
    expect(doorsAt('second', [16, 17, 18])).toBe(6);
  });

  it('counts every door when the plan lists no tiers, which means all owned', () => {
    expect(doorsAt('second')).toBe(6);
    expect(doorsAt('main')).toBe(5);
  });

  it('gives the main warehouse its starting door before any expansion', () => {
    expect(doorsAt('main', [])).toBe(1);
  });
});
