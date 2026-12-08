import { describe, expect, it } from 'vitest';
import { homeSimContext, type HomeDoor, type HomePiece } from './home-belts';
import { EMPTY_SIM, rerouteSim, stepSim, type SimContext, type SimState } from './live-sim';
import { DEFAULT_SIM_SETTINGS } from '@/store/sim-stats';

const STRAIGHT = 'BP_ConveyorBelt_Straight_Tier1';
const SPLITTER = 'BP_ConveyorBelt_Splitter';

/** Ten pieces east along row 0, a smart splitter on the fifth, three pieces up from it. */
function floor(without: (id: string) => boolean = () => false) {
  const pieces: HomePiece[] = [
    ...Array.from({ length: 10 }, (_, k) => ({
      id: `main:${k}`, objectId: k === 4 ? SPLITTER : STRAIGHT, cell: { x: k, y: 0 }, rotation: 90 as const,
    })),
    ...Array.from({ length: 3 }, (_, j) => ({
      id: `branch:${j}`, objectId: STRAIGHT, cell: { x: 4, y: -1 - j }, rotation: 0 as const,
    })),
  ].filter((piece) => !without(piece.id));
  const doors: HomeDoor[] = [
    { id: 'in', cell: { x: 0, y: 0 }, side: 'W', kind: 'delivery' },
    { id: 'east', cell: { x: 9, y: 0 }, side: 'E', kind: 'export' },
    { id: 'up', cell: { x: 4, y: -3 }, side: 'S', kind: 'export' },
  ];
  return homeSimContext(pieces, doors, DEFAULT_SIM_SETTINGS);
}

/** Ten straight pieces east along row 0, from a delivery door to an export door. */
function belt(without: (k: number) => boolean = () => false) {
  const pieces: HomePiece[] = Array.from({ length: 10 }, (_, k) => ({
    id: `main:${k}`, objectId: STRAIGHT, cell: { x: k, y: 0 }, rotation: 90 as const,
  })).filter((_, k) => !without(k));
  const doors: HomeDoor[] = [
    { id: 'in', cell: { x: 0, y: 0 }, side: 'W', kind: 'delivery' },
    { id: 'east', cell: { x: 9, y: 0 }, side: 'E', kind: 'export' },
  ];
  return homeSimContext(pieces, doors, DEFAULT_SIM_SETTINGS);
}

function run(seconds: number, ctx: SimContext, from: SimState = EMPTY_SIM): SimState {
  let state = from;
  for (let t = 0; t < seconds; t += 0.25) state = stepSim(state, ctx, 0.25);
  return state;
}

const nodesOf = (state: SimState) => state.parcels.map((p) => p.cells[p.index]!.node);

describe('homeSimContext', () => {
  it('feeds the belt from its delivery door', () => {
    expect(floor().sources.map((s) => s.key)).toEqual(['main:0']);
  });

  it('shares parcels between the belt and the branch', () => {
    const state = run(120, floor());
    expect(state.exports['door:east']?.load ?? 0).toBeGreaterThan(0);
    expect(state.exports['door:up']?.load ?? 0).toBeGreaterThan(0);
    expect(state.fell).toBe(0);
  });

  it('sends everything up the branch once the way on is gone', () => {
    const state = run(120, floor((id) => id === 'main:5'));
    expect(state.exports['door:east']).toBeUndefined();
    expect(state.exports['door:up']?.load ?? 0).toBeGreaterThan(0);
    expect(state.fell).toBe(0);
  });
});

describe('a belt with a gap', () => {
  it('stops its parcels before the gap, as in the game', () => {
    // Pieces 0 to 4 lead nowhere: their parcels queue and stay, none falls.
    const state = run(300, belt((k) => k === 5));
    expect(state.fell).toBe(0);
    expect(state.exports['door:east']).toBeUndefined();
    const before = nodesOf(state).filter((node) => /^main:[0-4]$/.test(node));
    expect(new Set(before).size).toBe(5);
    // Still there a minute later: the queue holds.
    const later = run(60, belt((k) => k === 5), state);
    expect(later.fell).toBe(0);
    expect(later.parcels.length).toBe(state.parcels.length);
  });

  it('sends parcels already out along the belt as it is now', () => {
    const whole = run(60, belt());
    const gapped = belt((k) => k === 5);
    const on5 = nodesOf(whole).filter((node) => node === 'main:5').length;
    let state = rerouteSim(whole, gapped);
    // The parcel standing on the piece taken away falls; no other does.
    expect(state.fell).toBe(on5);
    state = run(60, gapped, state);
    expect(nodesOf(state)).not.toContain('main:5');
    expect(state.fell).toBe(on5);
    // Put back, the queue moves on to the door.
    const load = state.exports['door:east']?.load ?? 0;
    const whole2 = belt();
    state = run(60, whole2, rerouteSim(state, whole2));
    expect(state.exports['door:east']?.load ?? 0).toBeGreaterThan(load);
  });
});
