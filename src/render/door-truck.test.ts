import { describe, expect, it } from 'vitest';
import { placeTruck, TRUCK_CAB, TRUCK_LIGHTS, TRUCK_UNDER, TRUCK_WINDSCREEN } from './door-truck';

const SIZE = 10;
const BAY = { x: 100, y: 100, w: 3 * SIZE, h: 3 * SIZE };

/** Every point a path names. They only use M, L, Q and Z, so it stays within these. */
const points = (d: string) =>
  [...d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => ({ x: Number(m[1]), y: Number(m[2]) }));

describe('the truck at a door', () => {
  // An exported image leaves 4 cells around the building, and neighbouring doors share the wall.
  it('stays 3 cells wide and 4 deep', () => {
    for (const { x, y } of points(TRUCK_UNDER + TRUCK_CAB + TRUCK_WINDSCREEN + TRUCK_LIGHTS)) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(3);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(4);
    }
  });

  it.each([
    ['N', 115, 140], ['S', 115, 90], ['E', 140, 115], ['W', 90, 115],
  ] as const)('points its bonnet away from the wall on side %s', (side, x, y) => {
    const { origin, turn } = placeTruck(BAY, SIZE, side);
    // The middle of the bonnet, 1.5 along and 4 out, turned the way a canvas turns it.
    const [along, out] = [1.5 * SIZE, 4 * SIZE];
    expect(origin.x + along * Math.cos(turn) - out * Math.sin(turn)).toBeCloseTo(x);
    expect(origin.y + along * Math.sin(turn) + out * Math.cos(turn)).toBeCloseTo(y);
  });
});
