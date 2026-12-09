import { describe, it, expect } from 'vitest';
import { decodePlan, encodePlan, planFromJson, planToJson } from './serialize';
import type { Plan } from './types';

// The workshop's shape (Plan.workshop), like the game's sandbox custom warehouse, must survive
// every way a plan travels, and a plan without one must still encode as before.

const belt = { id: 'a', objectId: 'BP_ConveyorBelt_Straight_Tier1', warehouse: 'workshop' as const, floor: 0, cell: { x: 70, y: 3 }, rotation: 90 as const, tier: 1 };

const shaped: Plan = {
  gameVersion: 'UE5.3-2026-07',
  warehouse: 'workshop',
  placements: [belt],
  workshop: {
    w: 80, h: 15, doors: [
      { side: 'N', at: 42, kind: 'delivery' },
      { side: 'S', at: 12, kind: 'country-export' },
      { side: 'E', at: 7, kind: 'country-export' },
      { side: 'W', at: 2, kind: 'reject' },
    ],
  },
  doorCountries: { 'second-country-0-a': 'Cristin', 'workshop-S-12': 'Yatdanica' },
};

const withoutIds = (plan: Plan) => ({ ...plan, placements: plan.placements.map(({ id, ...rest }) => rest) });

describe('workshop shape through JSON', () => {
  it('survives a round trip, door countries included', () => {
    expect(planFromJson(planToJson(shaped))).toEqual(shaped);
  });

  it('drops the country of a workshop door that does not exist', () => {
    const json = JSON.stringify({ ...shaped, doorCountries: { 'workshop-S-11': 'Cristin', 'workshop-N-42': 'Cristin', 'workshop-W-2': 'Cristin' } });
    expect('doorCountries' in planFromJson(json)).toBe(false);
  });

  it('drops a shape it cannot trust, keeping the plan', () => {
    const plan = planFromJson(JSON.stringify({ ...shaped, workshop: { w: 500, h: 15 } }));
    expect('workshop' in plan).toBe(false);
    expect(plan.placements).toHaveLength(1);
    // The game's picker moves by 5: a size in between is not one it makes.
    expect('workshop' in planFromJson(JSON.stringify({ ...shaped, workshop: { w: 33, h: 15 } }))).toBe(false);
  });
});

describe('workshop shape through a share link', () => {
  it('survives a round trip, door countries included', async () => {
    expect(withoutIds(await decodePlan(await encodePlan(shaped)))).toEqual(withoutIds(shaped));
  });

  it('survives with no doors and nothing else after the columns', async () => {
    const bare: Plan = { gameVersion: 'UE5.3-2026-07', warehouse: 'workshop', placements: [], workshop: { w: 10, h: 80 } };
    expect(await decodePlan(await encodePlan(bare))).toEqual(bare);
  });

  it('leaves a plan without a shape exactly as it encoded before', async () => {
    const { workshop, ...old } = shaped;
    const decoded = await decodePlan(await encodePlan({ ...old, doorCountries: { 'second-country-0-a': 'Cristin' } }));
    expect('workshop' in decoded).toBe(false);
  });
});
