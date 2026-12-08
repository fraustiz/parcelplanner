import { describe, it, expect, beforeEach } from 'vitest';
import { useEditor } from './editor';
import type { Plan } from '@/core/types';

const plan = (over: Partial<Plan> = {}): Plan => ({ gameVersion: 'test', warehouse: 'workshop', placements: [], ...over });

beforeEach(() => {
  useEditor.setState({
    plan: plan(), floor: 0, locale: 'en', selectedIds: [], drag: null, budget: null,
    undoStack: [], redoStack: [], sharedOverWork: false, heldEdit: null,
  });
});

const state = () => useEditor.getState();

describe('workshop editing', () => {
  it('resizes within 10 to 80', () => {
    state().setWorkshopSize(5, 200);
    expect(state().plan.workshop).toEqual({ w: 10, h: 80 });
  });

  it('adds doors, and refuses one past the wall or too close', () => {
    state().setWorkshopSize(20, 20);
    expect(state().addWorkshopDoor({ side: 'N', at: 10, kind: 'delivery' })).toBeNull();
    expect(state().addWorkshopDoor({ side: 'N', at: 11, kind: 'country-export' })).toBe('crowded');
    expect(state().addWorkshopDoor({ side: 'E', at: 20, kind: 'country-export' })).toBe('outside');
    expect(state().plan.workshop?.doors).toEqual([{ side: 'N', at: 10, kind: 'delivery' }]);
  });

  it('adds as many exports as the walls hold', () => {
    state().setWorkshopSize(10, 10);
    for (const at of [0, 3, 6, 9]) expect(state().addWorkshopDoor({ side: 'S', at, kind: 'country-export' })).toBeNull();
    expect(state().plan.workshop?.doors).toHaveLength(4);
  });

  it('gives a workshop export a country, apart from the game doors', () => {
    useEditor.setState({ plan: plan({ doorCountries: { 'second-country-0-a': 'Cristin' } }) });
    state().addWorkshopDoor({ side: 'S', at: 30, kind: 'country-export' });
    state().setDoorCountry('workshop-S-30', 'Cristin');
    // The second warehouse keeps its door: one door per country within a building.
    expect(state().plan.doorCountries).toEqual({ 'second-country-0-a': 'Cristin', 'workshop-S-30': 'Cristin' });
  });

  it('refuses a country on an import door', () => {
    state().addWorkshopDoor({ side: 'N', at: 30, kind: 'delivery' });
    state().setDoorCountry('workshop-N-30', 'Cristin');
    expect(state().plan.doorCountries).toBeUndefined();
  });

  it('drops the doors a shrink leaves off the wall, with their countries', () => {
    state().addWorkshopDoor({ side: 'S', at: 50, kind: 'country-export' });
    state().addWorkshopDoor({ side: 'S', at: 5, kind: 'country-export' });
    state().setDoorCountry('workshop-S-50', 'Cristin');
    state().setDoorCountry('workshop-S-5', 'Yatdanica');
    state().setWorkshopSize(20, 20);
    expect(state().plan.workshop?.doors).toEqual([{ side: 'S', at: 5, kind: 'country-export' }]);
    expect(state().plan.doorCountries).toEqual({ 'workshop-S-5': 'Yatdanica' });
  });

  it('removes a door with its country', () => {
    state().addWorkshopDoor({ side: 'S', at: 5, kind: 'country-export' });
    state().setDoorCountry('workshop-S-5', 'Cristin');
    state().removeWorkshopDoor('workshop-S-5');
    expect(state().plan.workshop).toEqual({ w: 60, h: 60 });
    expect(state().plan.doorCountries).toBeUndefined();
  });
});
