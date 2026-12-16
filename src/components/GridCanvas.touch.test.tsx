// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, fireEvent, cleanup, act, screen } from '@testing-library/react';
import GridCanvas from './GridCanvas';
import { useEditor } from '@/store/editor';
import type { Placement } from '@/core/types';
import { COUNTRY_DIVERTER, diverterScreens, screenBox } from '@/core/diverters';
import { getCatalogue } from '@/data/catalogue';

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

  it('a run whose touchend was lost is undone when the next finger lands', () => {
    const { canvas } = setup();
    arm();
    fire(canvas, 'touchstart', [pointFor({ x: 2, y: 3 })]);
    hold();
    fire(canvas, 'touchmove', [pointFor({ x: 5, y: 3 })]);
    expect(placements().length).toBeGreaterThan(0);
    fire(canvas, 'touchstart', [pointFor({ x: 9, y: 9 })]);
    expect(placements()).toEqual([]);
    expect(useEditor.getState().gestureBusy).toBe(false);
  });

  it('a mouse press calls off a finger run whose end was lost', () => {
    const { canvas } = setup();
    arm();
    fire(canvas, 'touchstart', [pointFor({ x: 2, y: 3 })]);
    hold();
    fire(canvas, 'touchmove', [pointFor({ x: 5, y: 3 })]);
    act(() => { window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'mouse', bubbles: true })); });
    expect(placements()).toEqual([]);
    expect(useEditor.getState().gestureBusy).toBe(false);
  });

  it('a touch press elsewhere does not call off the run', () => {
    const { canvas } = setup();
    arm();
    fire(canvas, 'touchstart', [pointFor({ x: 2, y: 3 })]);
    hold();
    fire(canvas, 'touchmove', [pointFor({ x: 5, y: 3 })]);
    act(() => { window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch', bubbles: true })); });
    fire(canvas, 'touchend', []);
    expect(placements().length).toBe(4);
  });

  it('a run is undone when the page is hidden mid-drag', () => {
    const { canvas } = setup();
    arm();
    fire(canvas, 'touchstart', [pointFor({ x: 2, y: 3 })]);
    hold();
    fire(canvas, 'touchmove', [pointFor({ x: 5, y: 3 })]);
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    try {
      act(() => { document.dispatchEvent(new Event('visibilitychange')); });
    } finally {
      hidden.mockRestore();
    }
    expect(placements()).toEqual([]);
    expect(useEditor.getState().gestureBusy).toBe(false);
  });

  it('unmounting during a hold leaves no timer', () => {
    const { canvas, unmount } = setup();
    fire(canvas, 'touchstart', [pointFor({ x: 2, y: 3 })]);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});

const ring = (container: Element) => container.querySelector('[data-hold-ring]');
const RACK = 'BP_StorageRack_Medium'; // 1×3
const clip = (objectId: string) => [{ objectId, cell: { x: 0, y: 0 }, rotation: 0 as const, tier: 1 }];
const stubRect = (left: number, top: number, width = 320, height = 320) =>
  vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockReturnValue(
    { left, top, right: left + width, bottom: top + height, width, height, x: left, y: top, toJSON: () => ({}) } as DOMRect,
  );
/** `n` animation frames, each rendered before the next, as in a browser. */
const frames = (n: number) => {
  for (let i = 0; i < n; i++) act(() => { vi.advanceTimersByTime(16); });
};

describe('GridCanvas touch: feedback', () => {
  it('a hold shows a ring that fills under the finger, and goes on lift', () => {
    const { canvas } = setup();
    const container = canvas.parentElement!;
    fire(canvas, 'touchstart', [pointFor({ x: 2, y: 3 })]);
    expect(ring(container)?.getAttribute('data-held')).toBe('false');
    hold();
    expect(ring(container)?.getAttribute('data-held')).toBe('true');
    fire(canvas, 'touchend', []);
    expect(ring(container)).toBeNull();
    fire(canvas, 'touchstart', [pointFor({ x: 2, y: 3 })]);
    fire(canvas, 'touchmove', [pointFor({ x: 2, y: 3 }, 60)]);
    expect(ring(container)).toBeNull();
    fire(canvas, 'touchend', []);
  });

  it('the ring sits under the finger on a canvas below a top bar', () => {
    const rect = stubRect(0, 44);
    try {
      const { canvas } = setup();
      fire(canvas, 'touchstart', [{ clientX: 100, clientY: 144 }]);
      const style = (ring(canvas.parentElement!) as HTMLElement).style;
      expect([style.left, style.top]).toEqual(['100px', '100px']);
      fire(canvas, 'touchend', []);
    } finally {
      rect.mockRestore();
    }
  });

  it('the ring goes when a second finger lands before the hold, and after a pinch', () => {
    const { canvas } = setup();
    const container = canvas.parentElement!;
    const a = pointFor({ x: 2, y: 3 });
    fire(canvas, 'touchstart', [a]);
    fire(canvas, 'touchstart', [a, pointFor({ x: 6, y: 3 })]);
    expect(ring(container)).toBeNull();
    fire(canvas, 'touchend', [a]);
    expect(ring(container)).toBeNull();
    hold();
    expect(ring(container)).toBeNull();
    fire(canvas, 'touchend', []);
  });

  it('a hold with an object armed shows its ghost on the held cell', () => {
    const { canvas } = setup();
    arm();
    fire(canvas, 'touchstart', [pointFor({ x: 2, y: 3 })]);
    hold();
    expect(useEditor.getState().drag?.cell).toEqual({ x: 2, y: 3 });
    fire(canvas, 'touchend', []);
    expect(useEditor.getState().drag?.cell ?? null).toBeNull();
  });
});

describe('GridCanvas touch: paste, screens, card and notes', () => {
  it('a paste on touch: a tap moves the ghost, a tap on it commits', () => {
    useEditor.setState({ clipboard: clip(BELT), pasteAt: { x: 2, y: 2 } });
    const { canvas } = setup();
    tap(canvas, pointFor({ x: 6, y: 4 }));
    expect(useEditor.getState().pasteAt).toEqual({ x: 6, y: 4 });
    expect(placements()).toEqual([]);
    tap(canvas, pointFor({ x: 6, y: 4 }));
    expect(cells()).toEqual(['6,4']);
    expect(useEditor.getState().pasteAt).toBeNull();
  });

  it('a paste of a 1×3 rack is aimed by its centre', () => {
    useEditor.setState({ clipboard: clip(RACK), pasteAt: { x: 2, y: 2 } });
    const { canvas } = setup();
    tap(canvas, pointFor({ x: 6, y: 4 }));
    expect(useEditor.getState().pasteAt).toEqual({ x: 6, y: 3 });
  });

  it('a tap on a diverter screen opens its menu', () => {
    const diverter: Placement = { id: 'd', objectId: COUNTRY_DIVERTER, warehouse: 'main', floor: 0, cell: { x: 4, y: 4 }, rotation: 0, tier: 1 };
    const entry = getCatalogue().get(COUNTRY_DIVERTER)!;
    // A point on a screen that is also over the diverter itself.
    let at: Point | undefined;
    for (const s of diverterScreens(diverter, entry)) {
      const box = screenBox(s.cell, s.side);
      for (let i = 1; i < 10 && !at; i++) for (let j = 1; j < 10 && !at; j++) {
        const x = box.x + (box.w * i) / 10;
        const y = box.y + (box.h * j) / 10;
        if (Math.floor(x) === 4 && Math.floor(y) >= 4 && Math.floor(y) <= 6) at = { clientX: (x + 1) * CELL, clientY: (y + 1) * CELL };
      }
    }
    expect(at).toBeDefined();
    const { canvas } = setup([diverter]);
    tap(canvas, at!);
    expect(screen.getAllByRole('menuitemradio').length).toBeGreaterThan(0);
    // The menu is the answer to that tap: no card under it, nor after it.
    expect(screen.queryByRole('tooltip')).toBeNull();
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('a tap on an object shows its card; a pan hides it; a tap on bare ground hides it', () => {
    const { canvas } = setup([belt('a', 2, 3)]);
    tap(canvas, pointFor({ x: 2, y: 3 }));
    expect(screen.getByRole('tooltip')).toBeTruthy();
    fire(canvas, 'touchstart', [pointFor({ x: 6, y: 6 })]);
    fire(canvas, 'touchmove', [pointFor({ x: 6, y: 6 }, 50)]);
    expect(screen.queryByRole('tooltip')).toBeNull();
    fire(canvas, 'touchmove', [pointFor({ x: 6, y: 6 })]);
    fire(canvas, 'touchend', []);
    tap(canvas, pointFor({ x: 2, y: 3 }));
    expect(screen.getByRole('tooltip')).toBeTruthy();
    tap(canvas, pointFor({ x: 8, y: 8 }));
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('a card shown by a tap does not come back after the long-press menu closes', () => {
    const { canvas } = setup([belt('a', 2, 3)]);
    tap(canvas, pointFor({ x: 2, y: 3 }));
    longPress(canvas, pointFor({ x: 2, y: 3 }));
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('the card goes when its object is deleted', () => {
    const { canvas } = setup([belt('a', 2, 3)]);
    tap(canvas, pointFor({ x: 2, y: 3 }));
    expect(screen.getByRole('tooltip')).toBeTruthy();
    act(() => { useEditor.getState().deleteSelection(); });
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('a card shown by a tap follows its object when it changes', () => {
    const { canvas } = setup([belt('a', 2, 3)]);
    tap(canvas, pointFor({ x: 2, y: 3 }));
    expect(screen.getByRole('tooltip').textContent).toContain('0°');
    act(() => {
      useEditor.setState((s) => ({
        plan: { ...s.plan, placements: s.plan.placements.map((p) => ({ ...p, rotation: 90 as const })) },
      }));
    });
    expect(screen.getByRole('tooltip').textContent).toContain('90°');
  });

  it('a card shown by a tap on a note goes when the note does', () => {
    useEditor.setState((s) => ({
      plan: { ...s.plan, notes: [{ id: 'n', warehouse: 'main', floor: 0, cell: { x: 3, y: 3 }, text: 'Hello' }] },
    }));
    const { canvas } = setup();
    tap(canvas, pointFor({ x: 3, y: 3 }));
    expect(screen.getByRole('tooltip').textContent).toContain('Hello');
    act(() => { useEditor.setState((s) => ({ plan: { ...s.plan, notes: [] } })); });
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('a card shown by a tap goes when the view jumps elsewhere', () => {
    const rect = stubRect(0, 0);
    try {
      const { canvas } = setup([belt('a', 2, 3)]);
      tap(canvas, pointFor({ x: 2, y: 3 }));
      expect(screen.getByRole('tooltip')).toBeTruthy();
      const before = useEditor.getState().viewCentre;
      act(() => { useEditor.getState().showCell(0, { x: 60, y: 60 }); });
      expect(useEditor.getState().viewCentre).not.toEqual(before);
      expect(screen.queryByRole('tooltip')).toBeNull();
    } finally {
      rect.mockRestore();
    }
  });

  it('touching the plan saves an open note', () => {
    const { canvas } = setup();
    longPress(canvas, pointFor({ x: 3, y: 3 }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Leave a note here' }));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'hi' } });
    fire(canvas, 'touchstart', [pointFor({ x: 8, y: 8 })]);
    fire(canvas, 'touchend', []);
    expect((useEditor.getState().plan.notes ?? []).map((n) => n.text)).toEqual(['hi']);
  });
});

describe('GridCanvas touch: edge scrolling', () => {
  it('lays the run under the finger on a canvas below a top bar', () => {
    const rect = stubRect(0, 44);
    try {
      const { canvas } = setup();
      arm();
      fire(canvas, 'touchstart', [{ clientX: 160, clientY: 44 + 160 }]);
      hold();
      fire(canvas, 'touchmove', [{ clientX: 160, clientY: 44 + 315 }]);
      frames(6);
      fire(canvas, 'touchend', []);
      const last = [...placements()].sort((a, b) => b.cell.y - a.cell.y)[0]!;
      // Without scrolling, the finger would stop over cell y 8.
      expect(last.cell.y).toBeGreaterThan(8);
      act(() => { useEditor.getState().endDrag(); });
      tap(canvas, { clientX: 160, clientY: 44 + 315 });
      expect(useEditor.getState().selectedIds).toEqual([last.id]);
    } finally {
      rect.mockRestore();
    }
  });

  it('a drag that starts near the edge does not scroll until the finger has left the band', () => {
    const rect = stubRect(0, 0);
    try {
      const { canvas } = setup();
      arm();
      const before = useEditor.getState().viewCentre;
      fire(canvas, 'touchstart', [{ clientX: 10, clientY: 160 }]);
      hold();
      fire(canvas, 'touchmove', [{ clientX: 10, clientY: 192 }]);
      frames(6);
      expect(useEditor.getState().viewCentre).toEqual(before);
      fire(canvas, 'touchend', []);
    } finally {
      rect.mockRestore();
    }
  });

  it('keeps the run under the finger while it scrolls, before any lift', () => {
    // A tall offset, so a point in the wrong coordinates lands cells away.
    const rect = stubRect(0, 200);
    try {
      const { canvas } = setup();
      arm();
      const start = useEditor.getState().viewCentre!;
      fire(canvas, 'touchstart', [{ clientX: 160, clientY: 200 + 160 }]);
      hold();
      fire(canvas, 'touchmove', [{ clientX: 160, clientY: 200 + 315 }]);
      frames(6);
      // The finger is 155 px (4.8 cells) below the centre; the run trails it
      // by at most the one frame the camera moves after it.
      const centre = useEditor.getState().viewCentre!;
      const deepest = Math.max(...placements().map((p) => p.cell.y));
      expect(centre.y).toBeGreaterThan(start.y);
      expect(deepest).toBeGreaterThanOrEqual(centre.y + 3);
      expect(deepest).toBeLessThanOrEqual(centre.y + 5);
      fire(canvas, 'touchend', []);
    } finally {
      rect.mockRestore();
    }
  });

  it('a lift right after a scrolling frame, before it is drawn, still ends the run under the finger', () => {
    const rect = stubRect(0, 0);
    try {
      for (let n = 1; n <= 8; n++) {
        cleanup();
        useEditor.setState((s) => ({ plan: { ...s.plan, placements: [] }, undoStack: [], redoStack: [], drag: null, selectedIds: [] }));
        const { canvas } = setup();
        arm();
        fire(canvas, 'touchstart', [{ clientX: 160, clientY: 160 }]);
        hold();
        fire(canvas, 'touchmove', [{ clientX: 160, clientY: 318 }]);
        frames(n);
        // One more frame that React has not rendered when the finger lifts.
        vi.advanceTimersByTime(16);
        fire(canvas, 'touchend', []);
        const last = [...placements()].sort((a, b) => b.cell.y - a.cell.y)[0]!;
        act(() => { useEditor.getState().endDrag(); });
        tap(canvas, { clientX: 160, clientY: 318 });
        expect({ n, selected: useEditor.getState().selectedIds }).toEqual({ n, selected: [last.id] });
      }
    } finally {
      rect.mockRestore();
    }
  });

  it('scrolls toward the top edge of a canvas below a top bar', () => {
    const rect = stubRect(0, 44);
    try {
      const { canvas } = setup();
      arm();
      const before = useEditor.getState().viewCentre!;
      fire(canvas, 'touchstart', [{ clientX: 160, clientY: 44 + 160 }]);
      hold();
      fire(canvas, 'touchmove', [{ clientX: 160, clientY: 44 + 10 }]);
      frames(6);
      expect(useEditor.getState().viewCentre!.y).toBeLessThan(before.y);
      fire(canvas, 'touchend', []);
    } finally {
      rect.mockRestore();
    }
  });

  it('a drag that starts near the edge scrolls once the finger has left the band and come back', () => {
    const rect = stubRect(0, 0);
    try {
      const { canvas } = setup();
      arm();
      const before = useEditor.getState().viewCentre!;
      fire(canvas, 'touchstart', [{ clientX: 10, clientY: 160 }]);
      hold();
      fire(canvas, 'touchmove', [{ clientX: 160, clientY: 160 }]);
      fire(canvas, 'touchmove', [{ clientX: 10, clientY: 160 }]);
      frames(6);
      expect(useEditor.getState().viewCentre!.x).toBeLessThan(before.x);
      fire(canvas, 'touchend', []);
    } finally {
      rect.mockRestore();
    }
  });

  it('stops scrolling when the finger lifts', () => {
    const rect = stubRect(0, 0);
    try {
      const { canvas } = setup();
      arm();
      fire(canvas, 'touchstart', [{ clientX: 160, clientY: 160 }]);
      hold();
      fire(canvas, 'touchmove', [{ clientX: 160, clientY: 318 }]);
      frames(2);
      fire(canvas, 'touchend', []);
      const after = useEditor.getState().viewCentre;
      frames(6);
      expect(useEditor.getState().viewCentre).toEqual(after);
    } finally {
      rect.mockRestore();
    }
  });

  it('stops scrolling when a second finger lands', () => {
    const rect = stubRect(0, 0);
    try {
      const { canvas } = setup();
      arm();
      fire(canvas, 'touchstart', [{ clientX: 160, clientY: 160 }]);
      hold();
      fire(canvas, 'touchmove', [{ clientX: 160, clientY: 318 }]);
      frames(2);
      fire(canvas, 'touchstart', [{ clientX: 160, clientY: 318 }, { clientX: 100, clientY: 100 }]);
      const after = useEditor.getState().viewCentre;
      frames(6);
      expect(useEditor.getState().viewCentre).toEqual(after);
    } finally {
      rect.mockRestore();
    }
  });

  it('unmounting during an edge-scrolling drag leaves no frame', () => {
    const rect = stubRect(0, 0);
    try {
      const { canvas, unmount } = setup();
      arm();
      fire(canvas, 'touchstart', [{ clientX: 160, clientY: 160 }]);
      hold();
      fire(canvas, 'touchmove', [{ clientX: 160, clientY: 318 }]);
      frames(1);
      unmount();
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      rect.mockRestore();
    }
  });
});

describe('GridCanvas touch: the long-press menu', () => {
  it('a long press on bare ground offers no pick or delete', () => {
    const { canvas } = setup([belt('a', 2, 3), belt('b', 4, 3)], ['a', 'b']);
    longPress(canvas, pointFor({ x: 8, y: 8 }));
    expect(screen.getByRole('menu')).toBeTruthy();
    expect(screen.queryByRole('menuitem', { name: 'Pick this object' })).toBeNull();
    expect(screen.queryByRole('menuitem', { name: 'Delete this object' })).toBeNull();
  });

  it('while armed, a long press on an object offers Pick', () => {
    const rack: Placement = { id: 'r', objectId: RACK, warehouse: 'main', floor: 0, cell: { x: 5, y: 2 }, rotation: 0, tier: 1 };
    const { canvas } = setup([rack]);
    arm();
    longPress(canvas, pointFor({ x: 5, y: 3 }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Pick this object' }));
    expect(useEditor.getState().drag?.objectId).toBe(RACK);
  });

  it('with several selected, a long press offers to delete only the object under the finger', () => {
    const { canvas } = setup([belt('a', 2, 3), belt('b', 4, 3)], ['a', 'b']);
    longPress(canvas, pointFor({ x: 2, y: 3 }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Delete this object' }));
    expect(placements().map((p) => p.id)).toEqual(['b']);
    expect(useEditor.getState().selectedIds).toEqual(['b']);
  });

  it('with one selected, Delete is not offered twice', () => {
    const { canvas } = setup([belt('a', 2, 3)], ['a']);
    longPress(canvas, pointFor({ x: 2, y: 3 }));
    expect(screen.queryByRole('menuitem', { name: 'Delete this object' })).toBeNull();
  });

  it('a long press on a bridge offers the conveyor underneath', () => {
    const crossing: Placement[] = [
      { id: 'bridge', objectId: 'BP_ConveyorBelt_Bridger', warehouse: 'main', floor: 0, cell: { x: 8, y: 4 }, rotation: 0, tier: 1 },
      { id: 'under', objectId: BELT, warehouse: 'main', floor: 0, cell: { x: 8, y: 5 }, rotation: 90, tier: 1 },
    ];
    const { canvas } = setup(crossing);
    longPress(canvas, pointFor({ x: 8, y: 5 }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Select the conveyor underneath' }));
    expect(useEditor.getState().selectedIds).toEqual(['under']);
  });
});
