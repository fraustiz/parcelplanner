// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, fireEvent, cleanup, screen, within } from '@testing-library/react';
import ContextMenu from './ContextMenu';
import { useEditor } from '@/store/editor';
import { fakeLayout } from './fake-layout';
import type { Placement } from '@/core/types';

afterEach(cleanup);

const belt = (id: string, x: number): Placement => ({
  id, objectId: 'BP_ConveyorBelt_Straight_Tier1', warehouse: 'main',
  floor: 0, cell: { x, y: 0 }, rotation: 0, tier: 1,
});

beforeEach(() => {
  useEditor.setState({
    plan: { gameVersion: 'test', warehouse: 'main', placements: [belt('a', 0), belt('b', 1)] },
    floor: 0, locale: 'en', selectedIds: ['a'], undoStack: [], redoStack: [],
  });
});

const menu = (onClose = vi.fn()) => {
  render(<ContextMenu anchor={{ x: 10, y: 10, cell: { x: 0, y: 0 } }} onClose={onClose} onNote={() => {}} />);
  return onClose;
};
const press = (key: string) => fireEvent.keyDown(document.activeElement!, { key });
const focused = () => document.activeElement?.textContent ?? '';

describe('the context menu from the keyboard', () => {
  it('focuses its first item on open', () => {
    menu();
    expect(focused()).toMatch(/^Rotate/);
  });

  it('moves with Up, Down, Home and End, wrapping at the ends', () => {
    menu();
    press('ArrowDown');
    expect(focused()).toMatch(/^Mirror/);
    press('End');
    expect(focused()).toMatch(/^Delete/);
    press('ArrowDown');
    expect(focused()).toMatch(/^Rotate/);
    press('ArrowUp');
    expect(focused()).toMatch(/^Delete/);
    press('Home');
    expect(focused()).toMatch(/^Rotate/);
  });

  it('opens Replace with Right and closes it with Left, back on Replace', () => {
    menu();
    const replace = screen.getByRole('menuitem', { name: /replace/i });
    expect(replace.getAttribute('aria-haspopup')).toBe('menu');
    expect(replace.getAttribute('aria-expanded')).toBe('false');

    replace.focus();
    press('ArrowRight');

    expect(replace.getAttribute('aria-expanded')).toBe('true');
    const sub = screen.getByRole('menu', { name: /replace/i });
    expect(sub.contains(document.activeElement)).toBe(true);

    press('ArrowLeft');
    expect(screen.queryByRole('menu', { name: /replace/i })).toBeNull();
    expect(document.activeElement).toBe(replace);
  });

  it('opens Replace with Enter as well', () => {
    menu();
    const replace = screen.getByRole('menuitem', { name: /replace/i });
    replace.focus();
    // A keyboard click carries detail 0.
    fireEvent.click(replace, { detail: 0 });
    expect(screen.getByRole('menu', { name: /replace/i }).contains(document.activeElement)).toBe(true);
  });

  it('Escape in the submenu closes only the submenu', () => {
    const onClose = menu();
    screen.getByRole('menuitem', { name: /replace/i }).focus();
    press('ArrowRight');
    press('Escape');
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.queryByRole('menu', { name: /replace/i })).toBeNull();
  });

  it('Escape closes the menu and is marked handled, so the canvas keeps its selection', () => {
    let handled: boolean | null = null;
    const spy = (event: KeyboardEvent) => { handled = event.defaultPrevented; };
    window.addEventListener('keydown', spy);
    try {
      const onClose = menu();
      press('Escape');
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(handled).toBe(true);
    } finally {
      window.removeEventListener('keydown', spy);
    }
  });

  it('names the colour swatches by colour, inside a labelled group', () => {
    menu();
    const group = screen.getByRole('group', { name: /colour/i });
    expect(within(group).getByRole('menuitem', { name: 'Red' })).toBeTruthy();
    expect(within(group).getByRole('menuitem', { name: 'Light grey' })).toBeTruthy();
    expect(within(group).queryByRole('menuitem', { name: /#/ })).toBeNull();
  });

  it('holds nothing but items, groups and separators', () => {
    useEditor.setState({ selectedIds: ['a', 'b'] });
    menu();
    const root = screen.getByRole('menu');
    expect(root.getAttribute('aria-label')).toBe('2 objects selected');
    for (const child of root.children) {
      const role = child.getAttribute('role');
      const ok = role === 'menuitem' || role === 'separator' || role === 'group'
        || child.getAttribute('aria-hidden') === 'true'
        || child.querySelector('[role="menuitem"]') !== null;
      expect(ok).toBe(true);
    }
  });
});

describe('the context menu on a country door', () => {
  it("offers the door's country, and hands over to its picker", () => {
    const onClose = vi.fn();
    const onDoorCountry = vi.fn();
    render(<ContextMenu anchor={{ x: 10, y: 10, cell: { x: 7, y: 0 } }} onClose={onClose} onNote={() => {}} onDoorCountry={onDoorCountry} />);
    fireEvent.click(screen.getByRole('menuitem', { name: "This door's country…" }));
    expect(onDoorCountry).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it('has no such item elsewhere', () => {
    render(<ContextMenu anchor={{ x: 10, y: 10, cell: { x: 0, y: 0 } }} onClose={() => {}} onNote={() => {}} />);
    expect(screen.queryByRole('menuitem', { name: "This door's country…" })).toBeNull();
  });
});

describe('closing the menu on a phone', () => {
  it('closes on a tap elsewhere, which sends a pointerdown and no mousedown', () => {
    const onClose = menu();
    fireEvent.pointerDown(document.body);
    expect(onClose).toHaveBeenCalled();
  });
});

describe('the context menu on a phone', () => {
  afterEach(() => fakeLayout(null));
  const at = (y = 10, extra: Partial<{ touch: boolean; ground: boolean }> = {}) => ({ x: 10, y, cell: { x: 0, y: 0 }, ...extra });

  it('a long-press menu offers rotate back, vertical mirror and pick', () => {
    const onPick = vi.fn();
    render(<ContextMenu anchor={at(10, { touch: true })} onClose={() => {}} onNote={() => {}} touch={{ onPick }} />);
    expect(screen.getByRole('menuitem', { name: 'Mirror vertically' })).toBeTruthy();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Rotate back' }));
    expect(useEditor.getState().plan.placements.find((p) => p.id === 'a')!.rotation).toBe(270);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Pick this object' }));
    expect(onPick).toHaveBeenCalled();
  });

  it('the desktop menu does not', () => {
    menu();
    for (const name of ['Rotate back', 'Mirror vertically', 'Pick this object']) {
      expect(screen.queryByRole('menuitem', { name })).toBeNull();
    }
  });

  it('a touch on Replace does not open it by hover, a tap does', () => {
    menu();
    const replace = screen.getByRole('menuitem', { name: /replace/i });
    fireEvent.pointerEnter(replace.parentElement!, { pointerType: 'touch' });
    expect(screen.queryByRole('menu', { name: /replace/i })).toBeNull();
    fireEvent.click(replace, { detail: 1 });
    expect(screen.getByRole('menu', { name: /replace/i })).toBeTruthy();
  });

  it('a mouse still opens it by hover', () => {
    menu();
    const replace = screen.getByRole('menuitem', { name: /replace/i });
    fireEvent.pointerEnter(replace.parentElement!, { pointerType: 'mouse' });
    expect(screen.getByRole('menu', { name: /replace/i })).toBeTruthy();
    fireEvent.pointerLeave(replace.parentElement!, { pointerType: 'mouse' });
    expect(screen.queryByRole('menu', { name: /replace/i })).toBeNull();
  });

  it('rows are 44 px on a phone and the menu scrolls', () => {
    fakeLayout('phone');
    menu();
    const outer = screen.getAllByRole('menu')[0]!;
    expect(outer.className).toContain('overflow-y-auto');
    expect(outer.className).toContain('touch-manipulation');
    const swatches = screen.getByRole('group');
    for (const row of screen.getAllByRole('menuitem').filter((r) => !swatches.contains(r))) {
      expect(row.className).toContain('roomy:min-h-11');
    }
    fireEvent.click(screen.getByRole('menuitem', { name: /replace/i }), { detail: 1 });
    expect(screen.getByRole('menu', { name: /replace/i }).className).toContain('roomy:static');
    for (const row of within(screen.getByRole('menu', { name: /replace/i })).getAllByRole('menuitem')) {
      expect(row.className).toContain('roomy:min-h-11');
    }
  });

  it('on a desktop the menu neither scrolls nor takes touch-manipulation', () => {
    fakeLayout('desktop');
    menu();
    const outer = screen.getAllByRole('menu')[0]!;
    expect(outer.className).not.toContain('overflow-y-auto');
    expect(outer.className).not.toContain('touch-manipulation');
  });

  it('a ground menu stays a ground menu with a selection', () => {
    render(<ContextMenu anchor={at(10, { touch: true, ground: true })} onClose={() => {}} onNote={() => {}} touch={{}} />);
    expect(screen.getByRole('menuitem', { name: 'Leave a note here' })).toBeTruthy();
    expect(screen.queryByRole('menuitem', { name: /^Rotate/ })).toBeNull();
  });

  it('on a desktop the menu keeps its MENU_H placement', () => {
    fakeLayout('desktop');
    render(<ContextMenu anchor={at(window.innerHeight - 50)} onClose={() => {}} onNote={() => {}} />);
    expect(screen.getAllByRole('menu')[0]!.style.top).toBe(`${window.innerHeight - 190}px`);
  });

  it('on a phone, opening Replace near the bottom moves the menu up', () => {
    fakeLayout('phone');
    const rect = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const open = this.querySelector('[role="menu"]') !== null;
      const height = this.getAttribute('role') === 'menu' ? (open ? 340 : 150) : 0;
      return { left: 0, top: 0, right: 200, bottom: height, width: 200, height, x: 0, y: 0, toJSON: () => ({}) } as DOMRect;
    });
    try {
      render(<ContextMenu anchor={at(window.innerHeight - 50)} onClose={() => {}} onNote={() => {}} />);
      const outer = screen.getAllByRole('menu')[0]!;
      expect(outer.style.top).toBe(`${window.innerHeight - 150}px`);
      fireEvent.click(screen.getByRole('menuitem', { name: /replace/i }), { detail: 1 });
      expect(outer.style.top).toBe(`${Math.max(0, window.innerHeight - 340)}px`);
    } finally {
      rect.mockRestore();
    }
  });

  it('a long-press menu on a desktop layout (a tablet) is measured and scrolls too', () => {
    fakeLayout('desktop');
    const rect = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const height = this.getAttribute('role') === 'menu' ? 364 : 0;
      return { left: 0, top: 0, right: 200, bottom: height, width: 200, height, x: 0, y: 0, toJSON: () => ({}) } as DOMRect;
    });
    try {
      render(<ContextMenu anchor={at(window.innerHeight - 50, { touch: true })} onClose={() => {}} onNote={() => {}} touch={{}} />);
      const outer = screen.getAllByRole('menu')[0]!;
      expect(outer.style.top).toBe(`${Math.max(0, window.innerHeight - 364)}px`);
      expect(outer.className).toContain('overflow-y-auto');
    } finally {
      rect.mockRestore();
    }
  });

  it('a long press on a desktop layout (a tablet) gets the roomy menu, Replace opening inside it', () => {
    fakeLayout('desktop');
    render(<ContextMenu anchor={at(100, { touch: true })} onClose={() => {}} onNote={() => {}} touch={{}} />);
    const outer = screen.getAllByRole('menu')[0]!;
    expect(outer.hasAttribute('data-roomy')).toBe(true);
    fireEvent.click(screen.getByRole('menuitem', { name: /replace/i }), { detail: 1 });
    expect(screen.getByRole('menu', { name: /replace/i }).className).toContain('roomy:static');
  });

  it('a mouse menu on a desktop is not roomy', () => {
    fakeLayout('desktop');
    menu();
    expect(screen.getAllByRole('menu')[0]!.hasAttribute('data-roomy')).toBe(false);
  });

  it('swatches are a 5-column grid on a phone', () => {
    menu();
    const swatches = screen.getByRole('group');
    expect(swatches.querySelector('.roomy\\:grid-cols-5')).not.toBeNull();
  });
});
