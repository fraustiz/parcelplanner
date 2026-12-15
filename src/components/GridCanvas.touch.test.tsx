// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, fireEvent, cleanup, act, screen } from '@testing-library/react';
import GridCanvas from './GridCanvas';
import { useEditor } from '@/store/editor';
import type { Placement } from '@/core/types';

// Touch on the plan (approach 1b): one finger pans, a tap clicks, a hold then a
// drag lays a run, moves the selection or draws a box, a hold and lift opens
// the menu. jsdom has no `Touch`, so the events are built by hand.

afterEach(cleanup);
afterEach(() => { vi.useRealTimers(); });

const CELL = 32; // CELL_PX; the start camera is { x: -1, y: -1, zoom: 1 }
const BELT = 'BP_ConveyorBelt_Straight_Tier1';

type Point = { clientX: number; clientY: number };
const pointFor = (cell: { x: number; y: number }, dx = 0, dy = 0): Point => ({
  clientX: (cell.x + 1) * CELL + CELL / 2 + dx,
  clientY: (cell.y + 1) * CELL + CELL / 2 + dy,
});

const belt = (id: string, x: number, y = 0, warehouse: 'main' | 'second' = 'main'): Placement => ({
  id, objectId: BELT, warehouse, floor: 0, cell: { x, y }, rotation: 0, tier: 1,
});

type TouchType = 'touchstart' | 'touchmove' | 'touchend' | 'touchcancel';
const fire = (canvas: Element, type: TouchType, points: Point[], everywhere: Point[] = points) => {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'touches', { value: everywhere });
  Object.defineProperty(event, 'targetTouches', { value: points });
  act(() => { canvas.dispatchEvent(event); });
};
const hold = () => act(() => { vi.advanceTimersByTime(500); });

const tap = (canvas: Element, at: Point) => {
  fire(canvas, 'touchstart', [at]);
  fire(canvas, 'touchend', []);
};
/** Hold at `from`, drag through `path`, lift. */
const holdDrag = (canvas: Element, from: Point, ...path: Point[]) => {
  fire(canvas, 'touchstart', [from]);
  hold();
  for (const p of path) fire(canvas, 'touchmove', [p]);
  fire(canvas, 'touchend', []);
};
const longPress = (canvas: Element, at: Point) => {
  fire(canvas, 'touchstart', [at]);
  hold();
  fire(canvas, 'touchend', []);
};

const placements = () => useEditor.getState().plan.placements;
const cells = () => placements().map((p) => `${p.cell.x},${p.cell.y}`).sort();
const arm = () => act(() => { useEditor.getState().startDrag(BELT); });
const setup = (list: Placement[] = [], selectedIds: string[] = []) => {
  useEditor.setState((s) => ({ plan: { ...s.plan, placements: list }, selectedIds }));
  const { container, unmount } = render(<GridCanvas />);
  return { canvas: container.querySelector('canvas')!, unmount };
};

beforeEach(() => {
  vi.useFakeTimers();
  useEditor.setState({
    plan: { gameVersion: 'test', warehouse: 'main', placements: [] },
    floor: 0, locale: 'en', selectedIds: [], drag: null, marquee: null, clipboard: [], budget: null,
    notice: null, undoStack: [], redoStack: [],
    pasteAt: null, addMode: false, gestureBusy: false,
    sharedOverWork: false, heldEdit: null,
  });
});

describe('GridCanvas touch: taps', () => {
  it('a tap with an object armed places it at the finger', () => {
    const { canvas } = setup();
    arm();
    tap(canvas, pointFor({ x: 2, y: 3 }));
    expect(cells()).toEqual(['2,3']);
  });

  it('a tap selects what is under the finger', () => {
    const { canvas } = setup([belt('a', 2, 3)]);
    tap(canvas, pointFor({ x: 2, y: 3 }));
    expect(useEditor.getState().selectedIds).toEqual(['a']);
  });

  it('jitter under 8 px still taps', () => {
    const { canvas } = setup();
    arm();
    fire(canvas, 'touchstart', [pointFor({ x: 2, y: 3 })]);
    fire(canvas, 'touchmove', [pointFor({ x: 2, y: 3 }, 5)]);
    fire(canvas, 'touchend', []);
    expect(cells()).toEqual(['2,3']);
  });

  it('a one-finger drag pans and places nothing, even armed', () => {
    const { canvas } = setup();
    arm();
    fire(canvas, 'touchstart', [pointFor({ x: 2, y: 3 })]);
    fire(canvas, 'touchmove', [pointFor({ x: 2, y: 3 }, 100)]);
    fire(canvas, 'touchend', []);
    expect(placements()).toEqual([]);
    expect(useEditor.getState().selectedIds).toEqual([]);
  });

  it('with Add on, a tap adds to the selection', () => {
    const { canvas } = setup([belt('a', 2, 3), belt('b', 5, 3)], ['a']);
    act(() => { useEditor.setState({ addMode: true }); });
    tap(canvas, pointFor({ x: 5, y: 3 }));
    expect(useEditor.getState().selectedIds).toEqual(['a', 'b']);
  });

  it('a tap on a country door opens its picker', () => {
    useEditor.setState((s) => ({ plan: { ...s.plan, warehouse: 'second' } }));
    const { canvas } = setup([belt('a', 2, 3, 'second')], ['a']);
    useEditor.setState((s) => ({ plan: { ...s.plan, warehouse: 'second' } }));
    tap(canvas, pointFor({ x: 7, y: -1 }));
    expect(screen.getByRole('menu', { name: /^Door 1/ })).toBeTruthy();
  });

  it('a finger resting outside the canvas does not turn a tap into a pinch', () => {
    const { canvas } = setup();
    arm();
    const finger = pointFor({ x: 2, y: 3 });
    const stray = { clientX: 5, clientY: 900 };
    fire(canvas, 'touchstart', [finger], [stray, finger]);
    fire(canvas, 'touchend', [], [stray]);
    expect(cells()).toEqual(['2,3']);
  });

  it('a mouse click after a touch gesture still selects', () => {
    const { canvas } = setup([belt('a', 2, 3)]);
    fire(canvas, 'touchstart', [pointFor({ x: 6, y: 6 })]);
    fire(canvas, 'touchmove', [pointFor({ x: 6, y: 6 }, 50)]);
    fire(canvas, 'touchmove', [pointFor({ x: 6, y: 6 })]);
    fire(canvas, 'touchend', []);
    fireEvent.click(canvas, pointFor({ x: 2, y: 3 }));
    expect(useEditor.getState().selectedIds).toEqual(['a']);
  });
});

describe('GridCanvas touch: hold then drag', () => {
  it('lays a run, undone in one step', () => {
    const { canvas } = setup();
    arm();
    holdDrag(canvas, pointFor({ x: 2, y: 3 }), pointFor({ x: 3, y: 3 }), pointFor({ x: 5, y: 3 }));
    expect(cells()).toEqual(['2,3', '3,3', '4,3', '5,3']);
    expect(useEditor.getState().undoStack).toHaveLength(1);
  });

  it('on a selected object moves it', () => {
    const { canvas } = setup([belt('a', 2, 3)], ['a']);
    holdDrag(canvas, pointFor({ x: 2, y: 3 }), pointFor({ x: 3, y: 3 }), pointFor({ x: 4, y: 3 }));
    expect(cells()).toEqual(['4,3']);
  });

  it('elsewhere draws a box and selects what it caught', () => {
    const { canvas } = setup([belt('a', 2, 3), belt('b', 3, 3)]);
    holdDrag(canvas, pointFor({ x: 1, y: 2 }), pointFor({ x: 2, y: 3 }), pointFor({ x: 4, y: 4 }));
    expect([...useEditor.getState().selectedIds].sort()).toEqual(['a', 'b']);
  });

  it('with Add on, a box adds to the selection', () => {
    const { canvas } = setup([belt('a', 2, 3), belt('z', 9, 9)], ['z']);
    act(() => { useEditor.setState({ addMode: true }); });
    holdDrag(canvas, pointFor({ x: 1, y: 2 }), pointFor({ x: 2, y: 3 }), pointFor({ x: 4, y: 4 }));
    expect([...useEditor.getState().selectedIds].sort()).toEqual(['a', 'z']);
  });

  it('a hold and drag in one move still draws a box', () => {
    const { canvas } = setup([belt('a', 2, 3), belt('b', 3, 3)]);
    holdDrag(canvas, pointFor({ x: 1, y: 2 }), pointFor({ x: 4, y: 4 }));
    expect([...useEditor.getState().selectedIds].sort()).toEqual(['a', 'b']);
  });

  it('a slow finger that jitters still completes the hold', () => {
    const { canvas } = setup();
    const at = pointFor({ x: 2, y: 3 });
    fire(canvas, 'touchstart', [at]);
    for (let i = 1; i <= 6; i++) {
      act(() => { vi.advanceTimersByTime(100); });
      fire(canvas, 'touchmove', [{ clientX: at.clientX + (i % 2), clientY: at.clientY }]);
    }
    fire(canvas, 'touchend', []);
    expect(screen.getByRole('menu')).toBeTruthy();
  });

  it('the armed ghost goes when the run ends', () => {
    const { canvas } = setup();
    arm();
    holdDrag(canvas, pointFor({ x: 2, y: 3 }), pointFor({ x: 4, y: 3 }));
    expect(useEditor.getState().drag?.cell ?? null).toBeNull();
  });

  it('a hold-drag while pasting moves the ghost and commits nothing', () => {
    useEditor.setState({
      clipboard: [{ objectId: BELT, cell: { x: 0, y: 0 }, rotation: 0, tier: 1 }],
      pasteAt: { x: 2, y: 2 },
    });
    const { canvas } = setup();
    holdDrag(canvas, pointFor({ x: 2, y: 2 }), pointFor({ x: 4, y: 2 }), pointFor({ x: 6, y: 5 }));
    expect(useEditor.getState().pasteAt).toEqual({ x: 6, y: 5 });
    expect(placements()).toEqual([]);
  });
});

describe('GridCanvas touch: long press', () => {
  it('on empty ground opens the menu and keeps the armed object', () => {
    const { canvas } = setup();
    arm();
    longPress(canvas, pointFor({ x: 2, y: 3 }));
    expect(screen.getByRole('menu')).toBeTruthy();
    expect(useEditor.getState().drag).not.toBeNull();
    expect(placements()).toEqual([]);
  });

  it('on an object selects it and opens its menu', () => {
    const { canvas } = setup([belt('a', 2, 3)]);
    longPress(canvas, pointFor({ x: 2, y: 3 }));
    expect(useEditor.getState().selectedIds).toEqual(['a']);
    expect(screen.getByRole('menu')).toBeTruthy();
  });

  it('while pasting cancels the paste and opens nothing', () => {
    useEditor.setState({
      clipboard: [{ objectId: BELT, cell: { x: 0, y: 0 }, rotation: 0, tier: 1 }],
      pasteAt: { x: 2, y: 2 },
    });
    const { canvas } = setup();
    longPress(canvas, pointFor({ x: 6, y: 6 }));
    expect(useEditor.getState().pasteAt).toBeNull();
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('a box drawn on empty ground survives a pan and a tap inside it, and can be reserved', () => {
    const { canvas } = setup();
    holdDrag(canvas, pointFor({ x: 10, y: 10 }), pointFor({ x: 11, y: 11 }), pointFor({ x: 12, y: 12 }));
    // A pan, then a tap inside the box.
    fire(canvas, 'touchstart', [pointFor({ x: 4, y: 4 })]);
    fire(canvas, 'touchmove', [pointFor({ x: 4, y: 4 }, 0, 20)]);
    fire(canvas, 'touchmove', [pointFor({ x: 4, y: 4 })]);
    fire(canvas, 'touchend', []);
    tap(canvas, pointFor({ x: 11, y: 11 }));
    longPress(canvas, pointFor({ x: 11, y: 11 }));
    expect(screen.getByRole('menuitem', { name: 'Reserve this area' })).toBeTruthy();
  });
});

describe('GridCanvas touch: a second finger and other interruptions', () => {
  it('a second finger during a run undoes it, and Redo cannot bring it back', () => {
    const { canvas } = setup();
    arm();
    const from = pointFor({ x: 2, y: 3 });
    fire(canvas, 'touchstart', [from]);
    hold();
    fire(canvas, 'touchmove', [pointFor({ x: 5, y: 3 })]);
    expect(placements().length).toBeGreaterThan(0);
    fire(canvas, 'touchstart', [pointFor({ x: 5, y: 3 }), pointFor({ x: 9, y: 9 })]);
    expect(placements()).toEqual([]);
    fire(canvas, 'touchend', []);
    expect(placements()).toEqual([]);
    expect(useEditor.getState().redoStack).toEqual([]);
  });

  it('a touchcancel during a run undoes it', () => {
    const { canvas } = setup();
    arm();
    fire(canvas, 'touchstart', [pointFor({ x: 2, y: 3 })]);
    hold();
    fire(canvas, 'touchmove', [pointFor({ x: 5, y: 3 })]);
    fire(canvas, 'touchcancel', []);
    expect(placements()).toEqual([]);
  });

  it('a second finger during a box selects nothing', () => {
    const { canvas } = setup([belt('a', 2, 3)]);
    fire(canvas, 'touchstart', [pointFor({ x: 1, y: 2 })]);
    hold();
    fire(canvas, 'touchmove', [pointFor({ x: 4, y: 4 })]);
    fire(canvas, 'touchstart', [pointFor({ x: 4, y: 4 }), pointFor({ x: 9, y: 9 })]);
    fire(canvas, 'touchend', []);
    expect(useEditor.getState().selectedIds).toEqual([]);
    expect(useEditor.getState().marquee).toBeNull();
  });

  it('a pinch places nothing, and the finger left after it is inert', () => {
    const { canvas } = setup();
    arm();
    const a = pointFor({ x: 2, y: 3 });
    const b = pointFor({ x: 6, y: 3 });
    fire(canvas, 'touchstart', [a]);
    fire(canvas, 'touchstart', [a, b]);
    fire(canvas, 'touchmove', [a, pointFor({ x: 7, y: 3 })]);
    fire(canvas, 'touchend', [a]);
    fire(canvas, 'touchmove', [pointFor({ x: 2, y: 5 })]);
    fire(canvas, 'touchend', []);
    expect(placements()).toEqual([]);
  });

  it('unmounting during a hold leaves no timer', () => {
    const { canvas, unmount } = setup();
    fire(canvas, 'touchstart', [pointFor({ x: 2, y: 3 })]);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
