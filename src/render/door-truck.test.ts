import { describe, expect, it } from 'vitest';
import { doorTruck } from './door-truck';

const SIZE = 10;
const BAY = { x: 100, y: 100, w: 3 * SIZE, h: 3 * SIZE };

describe('doorTruck', () => {
  // An exported image leaves 4 cells around the building, and neighbouring doors share the wall.
  it.each(['N', 'S', 'E', 'W'] as const)('stays 3 cells wide and 4 deep on side %s', (side) => {
    const { wheels, mirrors, ...rest } = doorTruck(BAY, SIZE, side);
    const parts = [...wheels, ...mirrors, ...Object.values(rest)];
    const [left, top] = [side === 'W' ? 90 : 100, side === 'S' ? 90 : 100];
    const [right, bottom] = [side === 'E' ? 140 : 130, side === 'N' ? 140 : 130];
    for (const part of parts) {
      expect(part.x).toBeGreaterThanOrEqual(left);
      expect(part.y).toBeGreaterThanOrEqual(top);
      expect(part.x + part.w).toBeLessThanOrEqual(right);
      expect(part.y + part.h).toBeLessThanOrEqual(bottom);
    }
  });
});
