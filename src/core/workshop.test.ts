import { describe, it, expect } from 'vitest';
import { buildGraph } from './graph';
import { canPlace } from './occupancy';
import {
  benchWithoutDoors, cleanWorkshop, fittingDoors, withWorkshop, workshopDoorRefusal, workshopDoors, workshopSize,
} from './workshop';
import { getCatalogue } from '@/data/catalogue';
import { planDoors, planUnlocked } from '@/data/plan-geometry';
import { countryDoorAt, countryDoorNumber } from '@/data/countries';
import { WAREHOUSES } from '@/data/warehouses';
import type { Placement, Plan } from './types';

const bench = (over: Partial<Plan> = {}): Plan => ({
  gameVersion: 'test', warehouse: 'workshop', placements: [], ...over,
});

describe('workshop size', () => {
  it('is the original 60 x 60 bench without a shape', () => {
    expect(workshopSize(bench())).toEqual({ w: 60, h: 60 });
    expect(withWorkshop(WAREHOUSES, bench())).toBe(WAREHOUSES);
  });

  it('replaces only the workshop in the geometry', () => {
    const geometry = withWorkshop(WAREHOUSES, bench({ workshop: { w: 80, h: 12 } }));
    expect(geometry.workshop).toEqual([[{ x: 0, y: 0, w: 80, h: 12 }]]);
    expect(geometry.main).toBe(WAREHOUSES.main);
  });

  it('decides where objects can go', () => {
    const plan = bench({ workshop: { w: 10, h: 10 } });
    const belt: Placement = {
      id: 'a', objectId: 'BP_ConveyorBelt_Straight_Tier1', warehouse: 'workshop', floor: 0,
      cell: { x: 9, y: 9 }, rotation: 0, tier: 1,
    };
    expect(canPlace(plan, belt, getCatalogue(), planUnlocked(plan))).toBeNull();
    expect(canPlace(plan, { ...belt, cell: { x: 10, y: 9 } }, getCatalogue(), planUnlocked(plan))).not.toBeNull();
  });
});

describe('workshop doors', () => {
  const shape = { w: 20, h: 10, doors: [{ side: 'N' as const, at: 5, kind: 'delivery' as const }] };

  it('stand on their wall: top, bottom, left and right', () => {
    const doors = workshopDoors(bench({
      workshop: {
        w: 20, h: 10, doors: [
          { side: 'S', at: 3, kind: 'country-export' },
          { side: 'N', at: 4, kind: 'delivery' },
          { side: 'W', at: 2, kind: 'delivery' },
          { side: 'E', at: 7, kind: 'country-export' },
        ],
      },
    }));
    expect(doors.map((d) => d.cell)).toEqual([{ x: 3, y: 0 }, { x: 4, y: 9 }, { x: 0, y: 2 }, { x: 19, y: 7 }]);
    expect(doors.map((d) => d.id)).toEqual(['workshop-S-3', 'workshop-N-4', 'workshop-W-2', 'workshop-E-7']);
    expect(doors.every((d) => d.warehouse === 'workshop' && d.floor === 0)).toBe(true);
  });

  it('are refused past the end of a wall or within 3 cells of another', () => {
    expect(workshopDoorRefusal(shape, { side: 'N', at: 20 })).toBe('outside');
    expect(workshopDoorRefusal(shape, { side: 'W', at: 10 })).toBe('outside');
    expect(workshopDoorRefusal(shape, { side: 'N', at: 7 })).toBe('crowded');
    expect(workshopDoorRefusal(shape, { side: 'N', at: 8 })).toBeNull();
    // The other wall's door is far along its own wall.
    expect(workshopDoorRefusal(shape, { side: 'S', at: 5 })).toBeNull();
  });

  it('cannot share a corner cell with a door on the next wall', () => {
    const corner = { w: 20, h: 10, doors: [{ side: 'S' as const, at: 0, kind: 'delivery' as const }] };
    expect(workshopDoorRefusal(corner, { side: 'W', at: 0 })).toBe('crowded');
  });

  it('that no longer fit a smaller workshop are dropped', () => {
    expect(fittingDoors({ w: 5, h: 10 }, shape.doors)).toEqual([]);
    expect(fittingDoors({ w: 6, h: 10 }, shape.doors)).toEqual(shape.doors);
  });

  it('join the game doors, so the graph takes parcels in and out by them', () => {
    const plan = bench({
      workshop: { w: 10, h: 10, doors: [{ side: 'N', at: 5, kind: 'delivery' }, { side: 'S', at: 5, kind: 'country-export' }] },
    });
    const doors = planDoors(plan);
    expect(doors.filter((d) => d.warehouse === 'workshop').map((d) => d.kind)).toEqual(['delivery', 'country-export']);
    const graph = buildGraph(plan, getCatalogue(), doors);
    expect(graph).toBeDefined();
  });

  it('take a country by clicking their bay, numbered among the workshop doors', () => {
    const plan = bench({
      workshop: { w: 30, h: 10, doors: [{ side: 'S', at: 20, kind: 'country-export' }, { side: 'S', at: 5, kind: 'country-export' }] },
    });
    const doors = planDoors(plan);
    // The bay lies outside the top wall, above the door.
    const door = countryDoorAt('workshop', 0, { x: 5, y: -2 }, doors);
    expect(door?.id).toBe('workshop-S-5');
    expect(countryDoorNumber(door!, doors)).toBe(1);
    expect(countryDoorNumber(doors.find((d) => d.id === 'workshop-S-20')!, doors)).toBe(2);
  });

  it('make the workshop a warehouse whose dead ends count', () => {
    expect(benchWithoutDoors(bench())).toBe(true);
    expect(benchWithoutDoors(bench({ workshop: { w: 10, h: 10, doors: [{ side: 'N', at: 5, kind: 'delivery' }] } }))).toBe(false);
  });
});

describe('cleanWorkshop', () => {
  it('keeps a sound shape', () => {
    const shape = { w: 40, h: 25, doors: [{ side: 'E', at: 3, kind: 'country-export' }] };
    expect(cleanWorkshop(shape)).toEqual(shape);
  });

  it('drops an impossible size, and with it the shape', () => {
    expect(cleanWorkshop({ w: 9, h: 20 })).toBeUndefined();
    expect(cleanWorkshop({ w: 81, h: 20 })).toBeUndefined();
    expect(cleanWorkshop({ w: 20.5, h: 20 })).toBeUndefined();
    expect(cleanWorkshop('big')).toBeUndefined();
  });

  it('drops doors that are malformed, off the wall or clashing, keeping the rest', () => {
    expect(cleanWorkshop({
      w: 10, h: 10, doors: [
        { side: 'N', at: 5, kind: 'delivery' },
        { side: 'N', at: 6, kind: 'delivery' },
        { side: 'X', at: 1, kind: 'delivery' },
        { side: 'S', at: 99, kind: 'delivery' },
        { side: 'S', at: 1, kind: 'rocket' },
      ],
    })).toEqual({ w: 10, h: 10, doors: [{ side: 'N', at: 5, kind: 'delivery' }] });
  });
});
