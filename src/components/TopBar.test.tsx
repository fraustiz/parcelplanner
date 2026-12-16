// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, cleanup, fireEvent, within, act } from '@testing-library/react';
import TopBar from './TopBar';
import { fakeLayout } from './fake-layout';
import { BURGER_ROW } from './burger-row';
import { useEditor } from '@/store/editor';
import type { Placement } from '@/core/types';

// RTL's auto-cleanup needs a global `afterEach`, and vitest.config.ts has no
// `globals: true`, so DOM would linger between tests without this.
afterEach(cleanup);

const belt = (id: string, x: number, warehouse: 'main' | 'second' = 'main'): Placement => ({
  id, objectId: 'BP_ConveyorBelt_Straight_Tier1',
  warehouse, floor: 0, cell: { x, y: 0 }, rotation: 0, tier: 1,
});

beforeEach(() => {
  useEditor.setState({
    plan: {
      gameVersion: 'test', warehouse: 'main',
      placements: [],
    },
    floor: 0, locale: 'en', selectedIds: [], drag: null, budget: null,
    undoStack: [], redoStack: [],
  });
});

describe('TopBar', () => {
  it('reports no money at all — every figure lives in the status bar', () => {
    // Costs live in the status bar, which keeps the top bar on one line.
    useEditor.setState((s) => ({ plan: { ...s.plan, placements: [belt('a', 0)] } }));
    const { container } = render(<TopBar />);
    expect(container.textContent).not.toContain('$');
    expect(screen.queryByText(/This warehouse/)).toBeNull();
    expect(screen.queryByText(/Both warehouses/)).toBeNull();
  });

  it('no longer offers an expansions field', () => {
    render(<TopBar />);
    expect(screen.queryByText('Expansions owned')).toBeNull();
  });

  it('translates its labels into French', () => {
    useEditor.setState({ locale: 'fr' });
    render(<TopBar />);
    expect(screen.getByText('Entrepôt principal')).toBeTruthy();
  });

  it('offers a floor selector only for the second warehouse', () => {
    const { rerender } = render(<TopBar />);
    expect(screen.queryByText('Ground floor')).toBeNull();
    useEditor.setState((s) => ({ plan: { ...s.plan, warehouse: 'second' } }));
    rerender(<TopBar />);
    expect(screen.getByText('Ground floor')).toBeTruthy();
  });

  it('offers the workshop beside the two buildings, and switches to it', () => {
    render(<TopBar />);
    const building = screen.getByDisplayValue('Main warehouse') as HTMLSelectElement;
    expect([...building.options].map((o) => o.value)).toEqual(['main', 'second', 'workshop']);
    fireEvent.change(building, { target: { value: 'workshop' } });
    expect(useEditor.getState().plan.warehouse).toBe('workshop');
  });

});

describe('surviving a translating browser', () => {
  it('tells the browser not to translate the selectors', () => {
    // A browser translator rewriting <option> text makes React's commit throw
    // "Failed to execute 'removeChild'". translate="no" is inherited by the options.
    render(<TopBar />);
    const selects = document.querySelectorAll('select');
    expect(selects.length).toBeGreaterThan(0);
    for (const select of selects) expect(select.getAttribute('translate')).toBe('no');
  });
});

describe('TopBar semantics', () => {
  it('makes the app name the page heading and names both selects', () => {
    useEditor.setState((s) => ({ plan: { ...s.plan, warehouse: 'second', placements: [belt('a', 0, 'second')] } }));
    render(<TopBar />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('ParcelPlanner');
    // The selects give way first, so a 320 px phone never squashes the logo.
    expect(screen.getByRole('heading', { level: 1 }).className).toContain('shrink-0');
    // Held sideways, the logo gives its room to the edit tools (Jules); the
    // heading stays for screen readers.
    expect(screen.getByRole('heading', { level: 1 }).className).toContain('phone-landscape:sr-only');
    // Back in view while its link has keyboard focus.
    expect(screen.getByRole('heading', { level: 1 }).className).toContain('phone-landscape:focus-within:not-sr-only');
    // Twice each: the phone's copies have short names.
    expect(screen.getAllByRole('combobox', { name: 'Warehouse' })).toHaveLength(2);
    expect(screen.getAllByRole('combobox', { name: 'Floor' })).toHaveLength(2);
  });
});

describe('TopBar on a phone', () => {
  beforeEach(() => fakeLayout('phone'));
  afterEach(() => fakeLayout(null));

  it('never counts the burger as open in the desktop layout', () => {
    fakeLayout('desktop');
    render(<TopBar />);
    const burger = screen.getByRole('button', { name: 'Menu' });
    fireEvent.click(burger);
    expect(burger.getAttribute('aria-expanded')).toBe('false');
  });

  it('does not reopen the burger by itself after a trip through the desktop layout', () => {
    const { rerender } = render(<TopBar />);
    fireEvent.click(screen.getByRole('button', { name: 'Menu' }));
    fakeLayout('desktop');
    rerender(<TopBar />);
    fakeLayout('phone');
    rerender(<TopBar />);
    expect(screen.getByRole('button', { name: 'Menu' }).getAttribute('aria-expanded')).toBe('false');
  });

  it('gives every row of the burger the same full-width row style', () => {
    useEditor.setState((s) => ({ plan: { ...s.plan, placements: [belt('a', 0)] } }));
    render(<TopBar />);
    const menu = document.getElementById(screen.getByRole('button', { name: 'Menu' }).getAttribute('aria-controls')!)!;
    for (const name of [/storage planner/i, /suggest/i, /clear the plan/i, /switch between/i, /change language/i, /^export$/i]) {
      const row = within(menu).getAllByRole('button', { name })[0]!;
      for (const cls of BURGER_ROW.split(' ')) expect(row.className, String(name)).toContain(cls);
    }
  });

  it('keeps one line on a phone: logo, warehouse, floor, burger', () => {
    useEditor.setState((s) => ({ locale: 'fr', plan: { ...s.plan, warehouse: 'second', placements: [] } }));
    const { container } = render(<TopBar />);
    const header = container.querySelector('header')!;
    expect(header.className).toContain('phone:h-11');
    expect(header.className).toContain('phone:flex-nowrap');
    // Shown on an empty plan too.
    const phoneWarehouse = screen.getAllByRole('combobox', { name: 'Entrepôt' })
      .find((select) => select.className.includes('desktop:hidden'))!;
    expect(phoneWarehouse.className).not.toMatch(/(^| )hidden( |$)/);
    // Short, so the line keeps room for the full-screen button at 360 px.
    expect([...phoneWarehouse.querySelectorAll('option')].map((o) => o.textContent)).toEqual(['Principal', 'Second', 'Atelier']);
    const phoneFloor = screen.getAllByRole('combobox', { name: 'Niveau' })
      .find((select) => select.className.includes('desktop:hidden'))!;
    expect([...phoneFloor.querySelectorAll('option')].map((o) => o.textContent)).toEqual(['RDC', 'Étage']);
    const burger = screen.getByRole('button', { name: 'Menu' });
    expect(burger.className).toContain('desktop:hidden');
    expect(burger.getAttribute('aria-expanded')).toBe('false');
  });

  it('lists every action in the burger, which keeps Share messages in view', () => {
    useEditor.setState((s) => ({ plan: { ...s.plan, placements: [belt('a', 0)] } }));
    render(<TopBar />);
    const burger = screen.getByRole('button', { name: 'Menu' });
    const menu = document.getElementById(burger.getAttribute('aria-controls')!)!;
    expect(menu.className).toContain('phone:hidden');
    fireEvent.click(burger);
    expect(menu.className).toContain('phone:flex');
    // Still the row of actions on a desktop.
    expect(menu.className).toContain('desktop:flex');
    for (const name of [/copy share link/i, /^import$/i, /^export$/i, /storage planner/i, /suggest/i, /clear the plan/i]) {
      expect(within(menu).getByRole('button', { name })).toBeTruthy();
    }
    expect(within(menu).getByRole('link', { name: /gallery/i })).toBeTruthy();
    expect(within(menu).getByText(/not affiliated/i)).toBeTruthy();
    // A Share action does not close the burger, so its message stays in view.
    fireEvent.click(within(menu).getByRole('button', { name: /^export$/i }));
    expect(burger.getAttribute('aria-expanded')).toBe('true');
  });

  it('names every row of the burger in words, not by an icon alone', () => {
    useEditor.setState((s) => ({ plan: { ...s.plan, placements: [belt('a', 0)] } }));
    render(<TopBar />);
    const burger = screen.getByRole('button', { name: 'Menu' });
    const menu = document.getElementById(burger.getAttribute('aria-controls')!)!;
    const rows = [...menu.querySelectorAll('button, a[href^="/gallery"]')]
      // Desktop-only controls sit in a bare `hidden` wrapper.
      .filter((el) => el.closest('[role="menu"]') === null && el.closest('.hidden') === null);
    for (const row of rows) expect(row.textContent?.trim(), row.outerHTML.slice(0, 80)).not.toBe('');
  });

  it('puts the version warning in the burger', () => {
    useEditor.setState((s) => ({ plan: { ...s.plan, gameVersion: 'a-much-older-one' } }));
    render(<TopBar />);
    const warnings = screen.getAllByText(/another version of the game/);
    expect(warnings.some((w) => /(^| )hidden( |$)/.test(w.className) && w.className.includes('desktop:inline'))).toBe(true);
    const burger = screen.getByRole('button', { name: 'Menu' });
    const menu = document.getElementById(burger.getAttribute('aria-controls')!)!;
    expect(warnings.some((w) => menu.contains(w))).toBe(true);
  });

  it('closes the burger on Escape and on a tap outside it', () => {
    render(<TopBar />);
    const burger = screen.getByRole('button', { name: 'Menu' });
    fireEvent.click(burger);
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(burger.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(burger);
    fireEvent.pointerDown(document.body);
    expect(burger.getAttribute('aria-expanded')).toBe('false');
  });

  it('puts the full-screen button just before the burger, where the browser allows it', () => {
    Object.defineProperty(document, 'fullscreenEnabled', { configurable: true, value: true });
    try {
      render(<TopBar />);
      const burger = screen.getByRole('button', { name: 'Menu' });
      // The action row has the desktop's copy, hidden on a phone.
      const [bar, row] = screen.getAllByRole('button', { name: 'Full screen' });
      expect(burger.previousElementSibling).toBe(bar);
      // Directly: the burger's `[data-fullscreen]+&` margin rule needs the button as its sibling.
      expect(burger.previousElementSibling!.hasAttribute('data-fullscreen')).toBe(true);
      expect(row!.className).toContain('phone:hidden');
      // The burger gives its auto margin up, or the two would split the free space.
      expect(burger.className).toContain('[[data-fullscreen]+&]:ml-0');
    } finally {
      delete (document as { fullscreenEnabled?: boolean }).fullscreenEnabled;
    }
  });

  it('names the second warehouse 2nd in English, so it fits a 320 px phone beside the floor', () => {
    render(<TopBar />);
    const phoneWarehouse = screen.getAllByRole('combobox', { name: 'Warehouse' })
      .find((select) => select.className.includes('desktop:hidden'))!;
    expect([...phoneWarehouse.querySelectorAll('option')].map((o) => o.textContent)).toEqual(['Main', '2nd', 'Workshop']);
  });

  it('in the desktop layout while in full screen, puts the way out last in the action row', () => {
    fakeLayout('desktop');
    Object.defineProperty(document, 'fullscreenEnabled', { configurable: true, value: true });
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, value: document.documentElement });
    try {
      render(<TopBar />);
      const [bar, row] = screen.getAllByRole('button', { name: 'Exit full screen' });
      // The bar's copy is for the phone layout; the row's copy sits with the
      // desktop controls, so it never wraps alone onto a line of its own.
      expect(bar!.className).toContain('desktop:hidden');
      expect(row!.className).toContain('phone:hidden');
      expect(row!.parentElement!.lastElementChild).toBe(row);
      expect(row!.parentElement!.id).toBe(screen.getByRole('button', { name: 'Menu' }).getAttribute('aria-controls'));
    } finally {
      delete (document as { fullscreenEnabled?: boolean }).fullscreenEnabled;
      delete (document as { fullscreenElement?: Element | null }).fullscreenElement;
    }
  });

  it('keeps keyboard focus in the bar when the way out of full screen goes away', async () => {
    fakeLayout('desktop');
    let inFullscreen: Element | null = document.documentElement;
    Object.defineProperty(document, 'fullscreenEnabled', { configurable: true, value: true });
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => inFullscreen });
    document.exitFullscreen = () => {
      inFullscreen = null;
      document.dispatchEvent(new Event('fullscreenchange'));
      return Promise.resolve();
    };
    // jsdom lays nothing out: in the desktop layout, `desktop:hidden` is what hides.
    const rects = vi.spyOn(Element.prototype, 'getClientRects').mockImplementation(function (this: Element) {
      const hidden = this.closest('[class*="desktop:hidden"]') !== null;
      return (hidden ? [] : [{}]) as unknown as DOMRectList;
    });
    try {
      render(<TopBar />);
      const [, row] = screen.getAllByRole('button', { name: 'Exit full screen' });
      row!.focus();
      await act(async () => {
        fireEvent.click(row!);
        await new Promise((resolve) => setTimeout(resolve, 20));
      });
      expect(screen.queryByRole('button', { name: /full screen/i })).toBeNull();
      expect(document.activeElement).not.toBe(document.body);
      expect(document.querySelector('header')!.contains(document.activeElement)).toBe(true);
    } finally {
      rects.mockRestore();
      delete (document as { fullscreenEnabled?: boolean }).fullscreenEnabled;
      delete (document as { fullscreenElement?: Element | null }).fullscreenElement;
      delete (document as { exitFullscreen?: unknown }).exitFullscreen;
    }
  });

  it('gives focus to the copy in view when leaving full screen returns a narrow window to the phone layout', async () => {
    fakeLayout('desktop');
    let layout: 'desktop' | 'phone' = 'desktop';
    let inFullscreen: Element | null = document.documentElement;
    Object.defineProperty(document, 'fullscreenEnabled', { configurable: true, value: true });
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => inFullscreen });
    document.exitFullscreen = () => {
      inFullscreen = null;
      layout = 'phone';
      fakeLayout('phone');
      document.dispatchEvent(new Event('fullscreenchange'));
      return Promise.resolve();
    };
    // jsdom lays nothing out: hidden is what the layout's `hidden` class says.
    const rects = vi.spyOn(Element.prototype, 'getClientRects').mockImplementation(function (this: Element) {
      const hidden = this.closest(`[class*="${layout}:hidden"]`) !== null;
      return (hidden ? [] : [{}]) as unknown as DOMRectList;
    });
    try {
      render(<TopBar />);
      const [, row] = screen.getAllByRole('button', { name: 'Exit full screen' });
      row!.focus();
      await act(async () => {
        fireEvent.click(row!);
        await new Promise((resolve) => setTimeout(resolve, 20));
      });
      const burger = screen.getByRole('button', { name: 'Menu' });
      expect(document.activeElement).toBe(burger.previousElementSibling);
      expect(document.activeElement!.getAttribute('aria-label')).toBe('Full screen');
    } finally {
      rects.mockRestore();
      delete (document as { fullscreenEnabled?: boolean }).fullscreenEnabled;
      delete (document as { fullscreenElement?: Element | null }).fullscreenElement;
      delete (document as { exitFullscreen?: unknown }).exitFullscreen;
    }
  });
});
