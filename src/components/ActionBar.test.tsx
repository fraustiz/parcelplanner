// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { Profiler } from 'react';
import { render, cleanup, screen, fireEvent, act, within } from '@testing-library/react';
import ActionBar from './ActionBar';
import OpenSourceNotice from './OpenSourceNotice';
import { useEditor } from '@/store/editor';
import type { Placement } from '@/core/types';
import { fakeLayout } from './fake-layout';

// See TopBar.test.tsx: RTL's auto-cleanup needs a global `afterEach`, which
// this project's vitest config does not provide.
afterEach(() => {
  cleanup();
  fakeLayout(null);
});

const BELT = 'BP_ConveyorBelt_Straight_Tier1';
const RACK = 'BP_StorageRack_Medium'; // 1×3
const belt = (id: string, x: number): Placement => ({
  id, objectId: BELT, warehouse: 'main', floor: 0, cell: { x, y: 2 }, rotation: 0, tier: 1,
});
const clip = (objectId: string) => [{ objectId, cell: { x: 0, y: 0 }, rotation: 0 as const, tier: 1 }];

beforeEach(() => {
  window.localStorage.clear();
  // The bar shows on a phone (and a tablet); a desktop layout hides it.
  fakeLayout('phone');
  useEditor.setState({
    plan: { gameVersion: 'test', warehouse: 'main', placements: [belt('a', 2), belt('b', 6)] },
    floor: 0, locale: 'en', selectedIds: [], drag: null, clipboard: [], undoStack: [], redoStack: [],
    pasteAt: null, viewCentre: { x: 4, y: 4 }, addMode: false, gestureBusy: false,
    sharedOverWork: false, heldEdit: null,
  });
});

const bar = () => render(<ActionBar className="flex" />);
const button = (name: string) => screen.getByRole('button', { name });
const maybe = (name: string) => screen.queryByRole('button', { name });
const disabled = (name: string) => (button(name) as HTMLButtonElement).disabled;
const placement = (id: string) => useEditor.getState().plan.placements.find((p) => p.id === id);

describe('the action bar', () => {
  it('is a toolbar named for what it holds', () => {
    bar();
    expect(screen.getByRole('toolbar', { name: 'Editing tools' })).toBeTruthy();
  });

  it('with nothing to act on, only undo/redo follow the history', () => {
    bar();
    expect(disabled('Rotate')).toBe(true);
    expect(disabled('Mirror')).toBe(true);
    expect(disabled('Paste')).toBe(true);
    expect(disabled('Undo')).toBe(true);
    expect(disabled('Redo')).toBe(true);
    for (const name of ['Copy', 'Cut', 'Delete', 'Add to selection']) expect(maybe(name)).toBeNull();
  });

  it('paste centres the ghost on the view', () => {
    useEditor.setState({ clipboard: clip(RACK) });
    bar();
    fireEvent.click(button('Paste'));
    expect(useEditor.getState().pasteAt).toEqual({ x: 4, y: 3 });
  });

  it('rotate turns the selection', () => {
    useEditor.setState({ selectedIds: ['a'] });
    bar();
    fireEvent.click(button('Rotate'));
    expect(placement('a')!.rotation).toBe(90);
  });

  it('rotate turns a pending paste, not the selection', () => {
    useEditor.setState({ selectedIds: ['a'], clipboard: clip(RACK), pasteAt: { x: 4, y: 3 } });
    bar();
    fireEvent.click(button('Rotate'));
    expect(useEditor.getState().clipboard[0]!.rotation).toBe(90);
    expect(placement('a')!.rotation).toBe(0);
  });

  it('rotate keeps a pending paste centred where it was aimed', () => {
    const row = [0, 1, 2, 3].map((x) => ({ objectId: BELT, cell: { x, y: 0 }, rotation: 0 as const, tier: 1 }));
    // Centred on (4,4): the corner is (2,4).
    useEditor.setState({ clipboard: row, pasteAt: { x: 2, y: 4 } });
    bar();
    fireEvent.click(button('Rotate'));
    // Now a column of four, still centred on (4,4).
    expect(useEditor.getState().pasteAt).toEqual({ x: 4, y: 2 });
  });

  it('rotate turns the armed object', () => {
    useEditor.getState().startDrag(BELT);
    bar();
    fireEvent.click(button('Rotate'));
    expect(useEditor.getState().drag!.rotation).toBe(90);
  });

  it('rotate turns the armed object, not the selection', () => {
    useEditor.setState({ selectedIds: ['a'] });
    useEditor.getState().startDrag(BELT);
    bar();
    fireEvent.click(button('Rotate'));
    expect(useEditor.getState().drag!.rotation).toBe(90);
    expect(placement('a')!.rotation).toBe(0);
  });

  it('mirror flips a pending paste, not the selection', () => {
    useEditor.setState({ selectedIds: ['a'], clipboard: clip(BELT), pasteAt: { x: 4, y: 3 } });
    bar();
    fireEvent.click(button('Mirror'));
    expect(useEditor.getState().clipboard[0]!.mirrored).toBe(true);
    expect(placement('a')!.mirrored ?? false).toBe(false);
  });

  it('mirror flips the selection', () => {
    useEditor.setState({ selectedIds: ['a'] });
    bar();
    fireEvent.click(button('Mirror'));
    expect(placement('a')!.mirrored).toBe(true);
  });

  it('mirror flips the armed object, not the selection', () => {
    useEditor.setState({ selectedIds: ['a'] });
    useEditor.getState().startDrag(BELT);
    bar();
    fireEvent.click(button('Mirror'));
    expect(useEditor.getState().drag!.mirrored).toBe(true);
    expect(placement('a')!.mirrored ?? false).toBe(false);
  });

  it('rotate and mirror act on a pending paste, not the armed object', () => {
    useEditor.getState().startDrag(BELT);
    useEditor.setState({ clipboard: clip(BELT), pasteAt: { x: 4, y: 3 } });
    bar();
    fireEvent.click(button('Rotate'));
    expect(useEditor.getState().clipboard[0]!.rotation).toBe(90);
    fireEvent.click(button('Mirror'));
    expect(useEditor.getState().clipboard[0]!.mirrored).toBe(true);
    expect(useEditor.getState().drag!.rotation).toBe(0);
    expect(useEditor.getState().drag!.mirrored).toBe(false);
  });

  it('mirror flips the armed object', () => {
    useEditor.getState().startDrag(BELT);
    bar();
    fireEvent.click(button('Mirror'));
    expect(useEditor.getState().drag!.mirrored).toBe(true);
  });

  it('Paste here commits; Cancel drops it', () => {
    useEditor.setState({ clipboard: clip(BELT), pasteAt: { x: 4, y: 5 } });
    bar();
    expect(maybe('Paste')).toBeNull();
    fireEvent.click(button('Paste here'));
    expect(useEditor.getState().plan.placements.some((p) => p.cell.x === 4 && p.cell.y === 5)).toBe(true);
    expect(useEditor.getState().pasteAt).toBeNull();

    act(() => { useEditor.setState({ pasteAt: { x: 8, y: 8 } }); });
    const before = useEditor.getState().plan.placements.length;
    fireEvent.click(button('Cancel paste'));
    expect(useEditor.getState().pasteAt).toBeNull();
    expect(useEditor.getState().plan.placements).toHaveLength(before);
  });

  it('copy, cut and delete act on the selection', () => {
    useEditor.setState({ selectedIds: ['a'] });
    bar();
    fireEvent.click(button('Copy'));
    expect(useEditor.getState().clipboard).toHaveLength(1);
    expect(placement('a')).toBeDefined();
    fireEvent.click(button('Cut'));
    expect(placement('a')).toBeUndefined();
    act(() => { useEditor.setState({ selectedIds: ['b'] }); });
    fireEvent.click(button('Delete'));
    expect(placement('b')).toBeUndefined();
  });

  it('undo and redo follow the stacks', () => {
    useEditor.setState({ selectedIds: ['a'] });
    bar();
    fireEvent.click(button('Delete'));
    expect(disabled('Undo')).toBe(false);
    fireEvent.click(button('Undo'));
    expect(placement('a')).toBeDefined();
    expect(disabled('Redo')).toBe(false);
    fireEvent.click(button('Redo'));
    expect(placement('a')).toBeUndefined();
  });

  it('the bar does not zoom on a double tap', () => {
    process.env.NEXT_PUBLIC_OPEN_SOURCE_SINCE = new Date().toISOString().slice(0, 10);
    try {
      bar();
      expect(screen.getByRole('toolbar').className).toContain('touch-manipulation');
      render(<OpenSourceNotice />);
      expect(screen.getByRole('region').className).toContain('phone:bottom-16');
    } finally {
      delete process.env.NEXT_PUBLIC_OPEN_SOURCE_SINCE;
    }
  });

  it('while a touch gesture is in progress every button is disabled', () => {
    useEditor.setState({ selectedIds: ['a'], clipboard: clip(BELT) });
    useEditor.getState().deleteSelection();
    useEditor.setState({ selectedIds: ['b'] });
    useEditor.getState().deleteSelection();
    useEditor.getState().undo();
    useEditor.setState({ selectedIds: ['b'], gestureBusy: true });
    expect(useEditor.getState().undoStack.length).toBeGreaterThan(0);
    expect(useEditor.getState().redoStack.length).toBeGreaterThan(0);
    bar();
    const buttons = within(screen.getByRole('toolbar')).getAllByRole('button');
    expect(buttons.length).toBeGreaterThan(5);
    for (const b of buttons) expect((b as HTMLButtonElement).disabled).toBe(true);

    // Armed and pasting: the chip's ✕, Paste here and Cancel paste too.
    act(() => {
      useEditor.getState().startDrag(BELT);
      useEditor.setState({ pasteAt: { x: 4, y: 4 }, gestureBusy: true });
    });
    for (const name of ['Stop placing', 'Paste here', 'Cancel paste']) expect(disabled(name)).toBe(true);
    for (const b of within(screen.getByRole('toolbar')).getAllByRole('button')) {
      expect((b as HTMLButtonElement).disabled).toBe(true);
    }
  });

  it('the armed chip says what is armed', () => {
    useEditor.getState().startDrag(BELT);
    bar();
    expect(within(screen.getByRole('toolbar')).getByText('Straight Conveyor')).toBeTruthy();
  });

  it('the armed chip puts the object down', () => {
    useEditor.getState().startDrag(BELT);
    bar();
    fireEvent.click(button('Stop placing'));
    expect(useEditor.getState().drag).toBeNull();
  });

  it('Add shows with a selection, toggles, and turns off when the selection empties', () => {
    bar();
    expect(maybe('Add to selection')).toBeNull();
    act(() => { useEditor.setState({ selectedIds: ['a'] }); });
    const add = button('Add to selection');
    expect(add.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(add);
    expect(useEditor.getState().addMode).toBe(true);
    expect(button('Add to selection').getAttribute('aria-pressed')).toBe('true');
    act(() => { useEditor.setState({ selectedIds: [] }); });
    expect(useEditor.getState().addMode).toBe(false);
  });

  it('Add turns off where the bar is hidden: a mouse would select by a mode nothing shows', () => {
    fakeLayout('desktop');
    useEditor.setState({ selectedIds: ['a'], addMode: true });
    bar();
    expect(useEditor.getState().addMode).toBe(false);
  });

  it('Add stays on where the bar shows, a tablet included', () => {
    fakeLayout('tablet');
    useEditor.setState({ selectedIds: ['a'], addMode: true });
    bar();
    expect(useEditor.getState().addMode).toBe(true);
  });

  it('moving the armed ghost does not re-render the bar', () => {
    useEditor.getState().startDrag(BELT);
    let renders = 0;
    render(<Profiler id="bar" onRender={() => { renders += 1; }}><ActionBar className="flex" /></Profiler>);
    const before = renders;
    act(() => { useEditor.getState().moveDrag({ x: 3, y: 3 }); });
    act(() => { useEditor.getState().moveDrag({ x: 4, y: 3 }); });
    expect(renders).toBe(before);
  });
});
