import { describe, it, expect } from 'vitest';
import { buildGraph } from './graph';
import { canPlace } from './occupancy';
import {
  benchWithoutDoors, cleanWorkshop, clampWorkshopSize, fittingDoors, withWorkshop, workshopDoorRefusal, workshopDoors, workshopSize,
  workshopSlots,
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
  const shape = { w: 20, h: 10, doors: [{ side: 'N' as const, at: 7, kind: 'delivery' as const }] };

  it('have a slot every 5 cells, the door on its middle cell', () => {
    expect(workshopSlots(10)).toEqual([2, 7]);
    expect(workshopSlots(80)).toHaveLength(16);
    expect(workshopSlots(80).at(-1)).toBe(77);
  });

  it('stand on their wall: top, bottom, left and right', () => {
    const doors = workshopDoors(bench({
      workshop: {
        w: 20, h: 10, doors: [
          { side: 'S', at: 2, kind: 'country-export' },
          { side: 'N', at: 17, kind: 'delivery' },
          { side: 'W', at: 2, kind: 'delivery' },
          { side: 'E', at: 7, kind: 'reject' },
        ],
      },
    }));
    expect(doors.map((d) => d.cell)).toEqual([{ x: 2, y: 0 }, { x: 17, y: 9 }, { x: 0, y: 2 }, { x: 19, y: 7 }]);
    expect(doors.map((d) => d.id)).toEqual(['workshop-S-2', 'workshop-N-17', 'workshop-W-2', 'workshop-E-7']);
    expect(doors.every((d) => d.warehouse === 'workshop' && d.floor === 0)).toBe(true);
    // A reject door is an export that takes any cargo, as the game's reject bins are.
    expect(doors[3]).toMatchObject({ kind: 'export' });
    expect(doors[3]!.cargoTypes).toBeUndefined();
  });

  it('only go into a free slot of their wall', () => {
    expect(workshopDoorRefusal(shape, { side: 'N', at: 22, kind: 'delivery' })).toBe('outside');
    expect(workshopDoorRefusal(shape, { side: 'W', at: 12, kind: 'delivery' })).toBe('outside');
    expect(workshopDoorRefusal(shape, { side: 'N', at: 8, kind: 'delivery' })).toBe('outside');
    expect(workshopDoorRefusal(shape, { side: 'N', at: 7, kind: 'reject' })).toBe('taken');
    // The next slot, right beside it, is free.
    expect(workshopDoorRefusal(shape, { side: 'N', at: 12, kind: 'delivery' })).toBeNull();
    expect(workshopDoorRefusal(shape, { side: 'S', at: 7, kind: 'delivery' })).toBeNull();
  });

  it('may stand in both corner slots of a corner', () => {
    const corner = { w: 20, h: 10, doors: [{ side: 'S' as const, at: 2, kind: 'delivery' as const }] };
    expect(workshopDoorRefusal(corner, { side: 'W', at: 2, kind: 'delivery' })).toBeNull();
  });

  it('stop at 10 imports, as in the game, with no limit on exports', () => {
    const doors = workshopSlots(80).slice(0, 10).map((at) => ({ side: 'N' as const, at, kind: 'delivery' as const }));
    const full = { w: 80, h: 80, doors };
    expect(workshopDoorRefusal(full, { side: 'S', at: 2, kind: 'delivery' })).toBe('imports');
    expect(workshopDoorRefusal(full, { side: 'S', at: 2, kind: 'country-export' })).toBeNull();
    expect(workshopDoorRefusal(full, { side: 'S', at: 2, kind: 'reject' })).toBeNull();
  });

  it('that no longer fit a smaller workshop are dropped', () => {
    expect(fittingDoors({ w: 15, h: 10 }, [{ side: 'N', at: 17, kind: 'delivery' }])).toEqual([]);
    expect(fittingDoors({ w: 20, h: 10 }, [{ side: 'N', at: 17, kind: 'delivery' }])).toHaveLength(1);
  });

  it('join the game doors, so the graph takes parcels in and out by them', () => {
    const plan = bench({
      workshop: { w: 10, h: 10, doors: [{ side: 'N', at: 7, kind: 'delivery' }, { side: 'S', at: 7, kind: 'country-export' }] },
    });
    const doors = planDoors(plan);
    expect(doors.filter((d) => d.warehouse === 'workshop').map((d) => d.kind)).toEqual(['delivery', 'country-export']);
    const graph = buildGraph(plan, getCatalogue(), doors);
    expect(graph).toBeDefined();
  });

  it('take a country by clicking their bay, numbered among the workshop doors', () => {
    const plan = bench({
      workshop: { w: 30, h: 10, doors: [{ side: 'S', at: 22, kind: 'country-export' }, { side: 'S', at: 7, kind: 'country-export' }] },
    });
    const doors = planDoors(plan);
    // The bay lies outside the top wall, above the door.
    const door = countryDoorAt('workshop', 0, { x: 7, y: -2 }, doors);
    expect(door?.id).toBe('workshop-S-7');
    expect(countryDoorNumber(door!, doors)).toBe(1);
    expect(countryDoorNumber(doors.find((d) => d.id === 'workshop-S-22')!, doors)).toBe(2);
  });

  it('make the workshop a warehouse whose dead ends count', () => {
    expect(benchWithoutDoors(bench())).toBe(true);
    expect(benchWithoutDoors(bench({ workshop: { w: 10, h: 10, doors: [{ side: 'N', at: 7, kind: 'delivery' }] } }))).toBe(false);
  });
});

describe('cleanWorkshop', () => {
  it('keeps a sound shape', () => {
    const shape = { w: 40, h: 25, doors: [{ side: 'E', at: 12, kind: 'country-export' }, { side: 'N', at: 2, kind: 'reject' }] };
    expect(cleanWorkshop(shape)).toEqual(shape);
  });

  it('drops an impossible size, and with it the shape', () => {
    expect(cleanWorkshop({ w: 9, h: 20 })).toBeUndefined();
    expect(cleanWorkshop({ w: 81, h: 20 })).toBeUndefined();
    expect(cleanWorkshop({ w: 20.5, h: 20 })).toBeUndefined();
    expect(cleanWorkshop({ w: 33, h: 20 })).toBeUndefined();
    expect(cleanWorkshop('big')).toBeUndefined();
  });

  it('drops doors that are malformed, off a slot or clashing, keeping the rest', () => {
    expect(cleanWorkshop({
      w: 10, h: 10, doors: [
        { side: 'N', at: 7, kind: 'delivery' },
        { side: 'N', at: 7, kind: 'reject' },
        { side: 'N', at: 5, kind: 'delivery' },
        { side: 'X', at: 2, kind: 'delivery' },
        { side: 'S', at: 97, kind: 'delivery' },
        { side: 'S', at: 2, kind: 'rocket' },
      ],
    })).toEqual({ w: 10, h: 10, doors: [{ side: 'N', at: 7, kind: 'delivery' }] });
  });
});

describe('clampWorkshopSize', () => {
  it('gives a size the game picker offers: a multiple of 5 from 10 to 80', () => {
    expect([3, 12, 13, 33, 80, 200].map(clampWorkshopSize)).toEqual([10, 10, 15, 35, 80, 80]);
  });
});
