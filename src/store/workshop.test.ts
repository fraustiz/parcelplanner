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
  it('resizes within 10 to 80, in steps of 5', () => {
    state().setWorkshopSize(5, 200);
    expect(state().plan.workshop).toEqual({ w: 10, h: 80 });
    state().setWorkshopSize(33, 47);
    expect(state().plan.workshop).toEqual({ w: 35, h: 45 });
  });

  it('adds doors, and refuses one off a slot or in a taken one', () => {
    state().setWorkshopSize(20, 20);
    expect(state().addWorkshopDoor({ side: 'N', at: 12, kind: 'delivery' })).toBeNull();
    expect(state().addWorkshopDoor({ side: 'N', at: 12, kind: 'country-export' })).toBe('taken');
    expect(state().addWorkshopDoor({ side: 'N', at: 11, kind: 'country-export' })).toBe('outside');
    expect(state().addWorkshopDoor({ side: 'E', at: 22, kind: 'country-export' })).toBe('outside');
    expect(state().plan.workshop?.doors).toEqual([{ side: 'N', at: 12, kind: 'delivery' }]);
  });

  it('fills every slot of a wall, rejects included', () => {
    state().setWorkshopSize(10, 10);
    expect(state().addWorkshopDoor({ side: 'S', at: 2, kind: 'country-export' })).toBeNull();
    expect(state().addWorkshopDoor({ side: 'S', at: 7, kind: 'reject' })).toBeNull();
    expect(state().plan.workshop?.doors).toHaveLength(2);
  });

  it('gives a workshop export a country, apart from the game doors', () => {
    useEditor.setState({ plan: plan({ doorCountries: { 'second-country-0-a': 'Cristin' } }) });
    state().addWorkshopDoor({ side: 'S', at: 32, kind: 'country-export' });
    state().setDoorCountry('workshop-S-32', 'Cristin');
    // The second warehouse keeps its door: one door per country within a building.
    expect(state().plan.doorCountries).toEqual({ 'second-country-0-a': 'Cristin', 'workshop-S-32': 'Cristin' });
  });

  it('refuses a country on an import door', () => {
    state().addWorkshopDoor({ side: 'N', at: 32, kind: 'delivery' });
    state().setDoorCountry('workshop-N-32', 'Cristin');
    expect(state().plan.doorCountries).toBeUndefined();
  });

  it('drops the doors a shrink leaves off the wall, with their countries', () => {
    state().addWorkshopDoor({ side: 'S', at: 52, kind: 'country-export' });
    state().addWorkshopDoor({ side: 'S', at: 7, kind: 'country-export' });
    state().setDoorCountry('workshop-S-52', 'Cristin');
    state().setDoorCountry('workshop-S-7', 'Yatdanica');
    state().setWorkshopSize(20, 20);
    expect(state().plan.workshop?.doors).toEqual([{ side: 'S', at: 7, kind: 'country-export' }]);
    expect(state().plan.doorCountries).toEqual({ 'workshop-S-7': 'Yatdanica' });
  });

  it('removes a door with its country', () => {
    state().addWorkshopDoor({ side: 'S', at: 7, kind: 'country-export' });
    state().setDoorCountry('workshop-S-7', 'Cristin');
    state().removeWorkshopDoor('workshop-S-7');
    expect(state().plan.workshop).toEqual({ w: 60, h: 60 });
    expect(state().plan.doorCountries).toBeUndefined();
  });
});
