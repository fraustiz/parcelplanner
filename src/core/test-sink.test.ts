import { describe, expect, it } from 'vitest';
import { getCatalogue } from '@/data/catalogue';
import { DEFAULT_SIM_SETTINGS } from '@/store/sim-stats';
import { computeCost } from './cost';
import { deadEnds } from './dead-ends';
import { buildGraph } from './graph';
import { homeSimContext, type HomeDoor, type HomePiece } from './home-belts';
import { EMPTY_SIM, rerouteSim, stepSim, type SimContext, type SimState } from './live-sim';
import { decodePlan, encodePlan, planFromJson } from './serialize';
import { TEST_SINK } from './test-sink';
import type { Placement, Plan } from './types';
import { CATALOGUE_GAME_VERSION } from './version';

const STRAIGHT = 'BP_ConveyorBelt_Straight_Tier1';
const SPLITTER = 'BP_ConveyorBelt_Splitter';
const WEIGHT = 'BP_ConveyorBelt_CriteriaScanner_Weight';

const east = (id: string, x: number, y = 0, objectId = STRAIGHT): HomePiece =>
  ({ id, objectId, cell: { x, y }, rotation: 90 });
const sink = (id: string, x: number, y = 0): HomePiece =>
  ({ id, objectId: TEST_SINK, cell: { x, y }, rotation: 0 });
const DOOR: HomeDoor = { id: 'in', cell: { x: 0, y: 0 }, side: 'W', kind: 'delivery' };

const context = (pieces: HomePiece[], doors: HomeDoor[] = [DOOR]) =>
  homeSimContext(pieces, doors, DEFAULT_SIM_SETTINGS);

function run(seconds: number, ctx: SimContext, from: SimState = EMPTY_SIM): SimState {
  let state = from;
  for (let t = 0; t < seconds; t += 0.25) state = stepSim(state, ctx, 0.25);
  return state;
}

const plan = (placements: Placement[]): Plan =>
  ({ gameVersion: CATALOGUE_GAME_VERSION, warehouse: 'main', placements });
const placed = (id: string, objectId: string, x: number, y: number): Placement =>
  ({ id, objectId, warehouse: 'main', floor: 0, cell: { x, y }, rotation: 0, tier: 1 });

describe('the test sink in the preview', () => {
  it('removes parcels, counted apart from the delivered and the fallen', () => {
    const state = run(120, context([east('a', 0), east('b', 1), sink('s', 2)]));
    expect(state.removed).toBeGreaterThan(0);
    expect(state.delivered).toBe(0);
    expect(state.misSorted).toBe(0);
    expect(state.fell).toBe(0);
  });

  it('takes parcels as fast as an export door with endless room, whatever the belt', () => {
    const doors: HomeDoor[] = [DOOR, { id: 'out', cell: { x: 1, y: 0 }, side: 'E', kind: 'export' }];
    const line = [east('a', 0), east('b', 1)];
    const open = { ...context(line, doors), exportTrucks: undefined };
    const viaDoor = run(600, open).delivered;
    const viaSink = run(600, context([...line, sink('s', 2)])).removed;
    expect(viaSink).toBeGreaterThanOrEqual(viaDoor);
  });

  it('never stops taking parcels, unlike a truck that fills up', () => {
    const ctx = context([east('a', 0), sink('s', 1)]);
    const hour = run(3600, ctx);
    expect(run(600, ctx, hour).removed).toBeGreaterThan(hour.removed);
  });

  it('takes parcels from all four sides at once without one line slowing another', () => {
    const line = [east('a', 0), sink('s', 1)];
    const alone = run(600, context(line)).removed;
    const four = run(600, context(
      [
        ...line,
        { id: 'w', objectId: STRAIGHT, cell: { x: 2, y: 0 }, rotation: 270 },
        { id: 'n', objectId: STRAIGHT, cell: { x: 1, y: -1 }, rotation: 180 },
        { id: 'u', objectId: STRAIGHT, cell: { x: 1, y: 1 }, rotation: 0 },
      ],
      [
        DOOR,
        { id: 'in2', cell: { x: 2, y: 0 }, side: 'E', kind: 'delivery' },
        { id: 'in3', cell: { x: 1, y: -1 }, side: 'S', kind: 'delivery' },
        { id: 'in4', cell: { x: 1, y: 1 }, side: 'N', kind: 'delivery' },
      ],
    )).removed;
    expect(four).toBe(4 * alone);
  });

  it('empties both sides of a scanner', () => {
    const state = run(600, context([east('a', 0), east('scan', 1, 0, WEIGHT), sink('up', 1, -1), sink('down', 1, 1)]));
    expect(state.removed).toBeGreaterThan(10);
    expect(state.fell).toBe(0);
  });

  it('is a way on for a smart splitter', () => {
    const state = run(600, context([east('a', 0), east('split', 1, 0, SPLITTER), sink('on', 2), sink('up', 1, -1)]));
    expect(state.removed).toBeGreaterThan(10);
    expect(state.fell).toBe(0);
  });

  it('works right against a delivery door', () => {
    expect(run(60, context([sink('s', 0)])).removed).toBeGreaterThan(0);
  });

  it('does not feed an unloader standing against it, as a rack would', () => {
    const ctx = context([east('a', 0), sink('s', 1), east('un', 2, 0, 'BP_ConveyorBelt_Unloader')]);
    expect(ctx.sources).toHaveLength(1);
    expect(ctx.capacity.size).toBe(0);
  });

  it('does not empty a rack it stands against', () => {
    const ctx = context([
      east('a', 0), east('load', 1, 0, 'BP_ConveyorBelt_Loader'),
      { id: 'rack', objectId: 'BP_StorageRack_Medium', cell: { x: 2, y: 0 }, rotation: 0 },
      sink('s', 3),
    ]);
    expect(ctx.sources.map((s) => s.key)).toEqual(['a']);
    const state = run(300, ctx);
    expect(state.racks.rack).toHaveLength(8);
    expect(state.removed).toBe(0);
  });

  it('keeps the parcel sliding into it when the plan is edited', () => {
    const ctx = context([east('a', 0), sink('s', 1)]);
    let state = EMPTY_SIM;
    const onSink = () => state.parcels.some((p) => p.cells[p.index]!.node === 's');
    for (let i = 0; i < 400 && !onSink(); i++) state = stepSim(state, ctx, 0.25);
    expect(onSink()).toBe(true);
    const edited = rerouteSim(state, ctx);
    expect(edited.fell).toBe(0);
    expect(edited.parcels).toHaveLength(state.parcels.length);
    expect(run(5, ctx, edited).removed).toBeGreaterThan(0);
  });

  it('sends the parcels already waiting at a dead end into a sink placed there', () => {
    const waiting = run(120, context([east('a', 0), east('b', 1)]));
    expect(waiting.removed).toBe(0);
    const ctx = context([east('a', 0), east('b', 1), sink('s', 2)]);
    expect(run(30, ctx, rerouteSim(waiting, ctx)).removed).toBeGreaterThan(0);
  });
});

describe('the test sink in a plan', () => {
  it('is not a loose exit for the belt that feeds it', () => {
    // Rotation 0 carries parcels up the screen, towards smaller y.
    const belt = placed('b', STRAIGHT, 5, 6);
    expect(deadEnds(buildGraph(plan([belt]), getCatalogue(), []))).toHaveLength(1);
    expect(deadEnds(buildGraph(plan([belt, placed('s', TEST_SINK, 5, 5)]), getCatalogue(), []))).toEqual([]);
  });

  it('costs nothing and is not reported as unpriced', () => {
    const cost = computeCost(plan([placed('s', TEST_SINK, 5, 5)]), getCatalogue());
    expect(cost).toMatchObject({ total: 0, atMaxTier: 0, unpricedObjectIds: [] });
  });

  it('survives a share link and a JSON export, in a building and on the bench', async () => {
    const sinks = plan([
      placed('s', TEST_SINK, 5, 5),
      { ...placed('w', TEST_SINK, 7, 7), warehouse: 'workshop' },
    ]);
    const where = (p: Plan) => p.placements.map((x) => [x.objectId, x.warehouse, x.cell]);
    expect(where(await decodePlan(await encodePlan(sinks)))).toEqual(where(sinks));
    expect(where(planFromJson(JSON.stringify(sinks)))).toEqual(where(sinks));
  });
});
