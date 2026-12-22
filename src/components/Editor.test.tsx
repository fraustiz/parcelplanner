// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, cleanup, fireEvent, screen, act } from '@testing-library/react';
import Editor from './Editor';
import { DOOR_TRUCKS_KEY, PANELS_KEY, STORAGE_KEY, useEditor } from '@/store/editor';
import type { Placement } from '@/core/types';
import { planToJson } from '@/core/serialize';

afterEach(cleanup);

const belt: Placement = {
  id: 'a', objectId: 'BP_ConveyorBelt_Straight_Tier1', warehouse: 'main',
  floor: 0, cell: { x: 4, y: 4 }, rotation: 0, tier: 1,
};

beforeEach(() => {
  window.localStorage.clear();
  vi.stubGlobal('fetch', () => Promise.reject(new Error('no network in tests')));
  useEditor.setState({
    plan: { gameVersion: 'test', warehouse: 'main', placements: [] },
    locale: 'en', selectedIds: [], undoStack: [], redoStack: [],
    sharedOverWork: false, heldEdit: null,
  });
});

describe('undo and redo with Caps Lock on', () => {
  /** What the browser sends with Caps Lock on: the letter arrives uppercase
   * even though Shift is not held. */
  const ctrl = (key: string, shift = false) =>
    fireEvent.keyDown(window, { key, ctrlKey: true, shiftKey: shift });

  it('undoes on Ctrl+Z whatever the case of the letter', () => {
    // Shortcuts compare the lowercased key, so Caps Lock does not break undo.
    render(<Editor />);
    useEditor.getState().dispatch({ kind: 'add', placement: belt });

    ctrl('Z');

    expect(useEditor.getState().plan.placements).toHaveLength(0);
  });

  it('redoes on Ctrl+Y the same way', () => {
    render(<Editor />);
    useEditor.getState().dispatch({ kind: 'add', placement: belt });
    useEditor.getState().undo();

    ctrl('Y');

    expect(useEditor.getState().plan.placements).toHaveLength(1);
  });

  it('still tells Ctrl+Z from Ctrl+Shift+Z', () => {
    // Undo and redo are told apart by the Shift flag, never by the letter's case.
    render(<Editor />);
    useEditor.getState().dispatch({ kind: 'add', placement: belt });
    ctrl('z');
    expect(useEditor.getState().plan.placements).toHaveLength(0);

    ctrl('Z', true);
    expect(useEditor.getState().plan.placements).toHaveLength(1);
  });
});

describe('the page language', () => {
  it('follows the app language, both ways', () => {
    render(<Editor />);
    act(() => useEditor.getState().setLocale('fr'));
    expect(document.documentElement.lang).toBe('fr');
    act(() => useEditor.getState().setLocale('en'));
    expect(document.documentElement.lang).toBe('en');
  });
});

describe('the experimental truck doors', () => {
  it('come back on when this browser had them on', () => {
    useEditor.setState({ doorTrucks: false });
    window.localStorage.setItem(DOOR_TRUCKS_KEY, 'on');
    render(<Editor />);
    expect(useEditor.getState().doorTrucks).toBe(true);
  });
});

describe('following a short link', () => {
  afterEach(() => window.history.replaceState(null, '', '/'));

  it('says the shared plan is loading while it is fetched', () => {
    vi.stubGlobal('fetch', () => new Promise(() => {}));
    window.history.replaceState(null, '', '/s/k3n8Qw2p');
    render(<Editor />);
    expect(screen.getAllByRole('status').some((s) => s.textContent === 'Loading shared plan…')).toBe(true);
  });

  it('keeps your own plan and says so when the link is dead', async () => {
    window.localStorage.setItem(STORAGE_KEY, planToJson({ gameVersion: 'test', warehouse: 'main', placements: [belt] }));
    vi.stubGlobal('fetch', () => Promise.resolve(new Response('', { status: 404 })));
    window.history.replaceState(null, '', '/s/k3n8Qw2p');
    render(<Editor />);

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toMatch(/no longer exists or could not be read/);
    expect(useEditor.getState().plan.placements.map((p) => p.id)).toEqual(['a']);
    expect(screen.queryByText('Loading shared plan…')).toBeNull();

    fireEvent.click(screen.getAllByRole('button', { name: 'Close' }).find((b) => alert.contains(b))!);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('the side panels', () => {
  /** Whether a panel shows in the desktop layout: rendered, and its classes
   * show it there (see panel-visibility.ts). */
  const onDesktop = (panel: 'palette' | 'inspector') => {
    const cls = document.querySelector(`aside[data-panel="${panel}"]`)?.className ?? 'hidden';
    return cls.includes('desktop:flex') || /(^| )flex( |$)/.test(cls);
  };
  const desktopTab = (name: RegExp) =>
    screen.getAllByRole('button', { name }).find((b) => b.className.includes('desktop:flex'))!;

  it('close and open again from the canvas edge', () => {
    render(<Editor />);
    expect(onDesktop('palette')).toBe(true);

    fireEvent.click(desktopTab(/hide the object list/i));
    expect(onDesktop('palette')).toBe(false);

    fireEvent.click(desktopTab(/show the object list/i));
    expect(onDesktop('palette')).toBe(true);
  });

  it('close the inspector on the right the same way', () => {
    render(<Editor />);
    fireEvent.click(desktopTab(/hide the side panel/i));
    expect(onDesktop('inspector')).toBe(false);
    expect(desktopTab(/show the side panel/i).getAttribute('aria-expanded')).toBe('false');
  });

  it('come back as they were left, from this browser', () => {
    window.localStorage.setItem(PANELS_KEY, JSON.stringify({ palette: false, inspector: true }));
    render(<Editor />);
    expect(onDesktop('palette')).toBe(false);
    expect(desktopTab(/show the object list/i)).toBeTruthy();
  });
});

describe('side panels on a phone', () => {
  it('opens a phone panel without saving it or touching the desktop panels', () => {
    useEditor.setState({ panels: { palette: true, inspector: true }, phonePanels: { palette: false, inspector: false } });
    useEditor.getState().setPhonePanelOpen('palette', true);
    expect(useEditor.getState().phonePanels).toEqual({ palette: true, inspector: false });
    expect(useEditor.getState().panels).toEqual({ palette: true, inspector: true });
    expect(window.localStorage.getItem(PANELS_KEY)).toBeNull();
  });

  it('leaves the state alone when a phone panel is already as asked', () => {
    const before = { palette: false, inspector: false };
    useEditor.setState({ phonePanels: before });
    useEditor.getState().setPhonePanelOpen('palette', false);
    expect(useEditor.getState().phonePanels).toBe(before);
  });

  it('does not render a panel closed in both layouts', () => {
    window.localStorage.setItem(PANELS_KEY, JSON.stringify({ palette: true, inspector: false }));
    render(<Editor />);
    expect(document.querySelector('aside[data-panel="inspector"]')).toBeNull();
  });

  it('keeps the phone panels and tabs under the top bar menus and dialogs', () => {
    render(<Editor />);
    const row = document.querySelector('aside[data-panel="palette"]')!.parentElement!;
    expect(row.className).toContain('isolate');
  });

  it('shows each panel per layout: desktop by the saved state, phone by its own', () => {
    useEditor.setState((s) => ({ phonePanels: { palette: false, inspector: false }, plan: { ...s.plan, placements: [belt] } }));
    render(<Editor />);
    const palette = document.querySelector('aside[data-panel="palette"]')!;
    expect(palette.className).toContain('desktop:flex');
    expect(palette.className).not.toContain('phone:flex');
    const phoneTab = screen.getAllByRole('button', { name: 'Show the object list' })
      .find((b) => b.className.includes('phone:flex'))!;
    fireEvent.click(phoneTab);
    expect(palette.className).toMatch(/(^| )flex( |$)/);
    expect(palette.className).not.toMatch(/(^| )hidden( |$)/);
  });
});

describe('the action bar', () => {
  it('the portrait bar sits under the plan and the landscape one in the top bar', () => {
    render(<Editor />);
    const bars = screen.getAllByRole('toolbar', { name: 'Editing tools' });
    expect(bars).toHaveLength(2);
    const portrait = bars.find((b) => b.className.includes('phone-portrait:flex'))!;
    expect(portrait.closest('header')).toBeNull();
    const main = document.querySelector('main')!;
    expect(main.compareDocumentPosition(portrait) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(main.contains(portrait)).toBe(false);
    const landscape = bars.find((b) => b.className.includes('phone-landscape:flex'));
    expect(landscape?.closest('header')).not.toBeNull();
    // A tablet keeps the desktop layout but has no keys either: the top bar's one shows there.
    expect(landscape?.className).toContain('tablet:flex');
    // It takes the room left on the line and scrolls, so a selection that
    // adds buttons never wraps the top bar and moves the plan down.
    const classes = landscape!.className.split(' ');
    expect(classes).toEqual(expect.arrayContaining(['flex-1', 'min-w-0']));
    expect(classes.some((c) => c.endsWith('flex-none'))).toBe(false);
  });
});

describe('editing on a phone', () => {
  it('a phone gets no view-only line and no "open it on a computer" cover', () => {
    const { unmount } = render(<Editor />);
    expect(document.body.textContent).not.toMatch(/Viewing only|Plan your Parcel Simulator warehouse/);
    unmount();
    useEditor.setState((s) => ({ plan: { ...s.plan, placements: [belt] } }));
    render(<Editor />);
    expect(document.body.textContent).not.toMatch(/Viewing only|Plan your Parcel Simulator warehouse/);
  });

  it('the phone tabs are there on an empty plan', () => {
    render(<Editor />);
    const phoneTabs = screen.queryAllByRole('button', { name: /object list|side panel/i })
      .filter((b) => b.className.includes('phone:flex'));
    expect(phoneTabs).toHaveLength(2);
  });

  const withOneEdit = () => {
    useEditor.getState().dispatch({ kind: 'add', placement: belt });
    expect(useEditor.getState().plan.placements).toHaveLength(1);
  };

  it('Ctrl+Z on a focused checkbox still undoes the plan', () => {
    render(<Editor />);
    withOneEdit();
    const box = document.createElement('input');
    box.type = 'checkbox';
    document.body.appendChild(box);
    try {
      box.focus();
      fireEvent.keyDown(box, { key: 'z', ctrlKey: true });
      expect(useEditor.getState().plan.placements).toHaveLength(0);
    } finally {
      box.remove();
    }
  });

  it('Ctrl+Z in a text field leaves the plan alone', () => {
    render(<Editor />);
    withOneEdit();
    const field = document.createElement('textarea');
    document.body.appendChild(field);
    try {
      field.focus();
      fireEvent.keyDown(field, { key: 'z', ctrlKey: true });
      expect(useEditor.getState().plan.placements).toHaveLength(1);
    } finally {
      field.remove();
    }
  });
});
