// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, cleanup, screen, fireEvent } from '@testing-library/react';
import DiverterScreenMenu from './DiverterScreenMenu';
import { CARGO_DIVERTER, COUNTRY_DIVERTER } from '@/core/diverters';
import type { Placement } from '@/core/types';
import { useEditor } from '@/store/editor';

afterEach(cleanup);

const diverter = (objectId: string, over: Partial<Placement> = {}): Placement => ({
  id: 'd', objectId, warehouse: 'second', floor: 0, cell: { x: 4, y: 7 }, rotation: 90, tier: 1, ...over,
});

const start = (placement: Placement) => {
  useEditor.setState({
    plan: { gameVersion: 'test', warehouse: 'second', placements: [placement] },
    locale: 'en', realCountries: false, undoStack: [], redoStack: [],
    sharedOverWork: false, heldEdit: null,
  });
};

const placed = () => useEditor.getState().plan.placements[0]!;

describe('the screen picker on a diverter', () => {

  it('is placed by its real height, so its last rows stay on screen', () => {
    // jsdom's window is 768 px high; the rows on a phone make the menu this tall.
    const rect = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const height = this.getAttribute('role') === 'menu' ? 600 : 0;
      return { left: 0, top: 0, right: 200, bottom: height, width: 200, height, x: 0, y: 0, toJSON: () => ({}) } as DOMRect;
    });
    try {
      start(diverter(COUNTRY_DIVERTER));
      render(<DiverterScreenMenu placementId="d" screen={{ cell: 0, way: 'left' }} at={{ x: 10, y: 700 }} onClose={vi.fn()} />);
      expect(screen.getByRole('menu').style.top).toBe(`${window.innerHeight - 600 - 8}px`);
    } finally {
      rect.mockRestore();
    }
  });

  it('rows are a finger tall on a phone and a tablet, where a tap opens it', () => {
    render(<DiverterScreenMenu placementId="d" screen={{ cell: 0, way: 'left' }} at={{ x: 10, y: 10 }} onClose={vi.fn()} />);
    const rows = screen.getAllByRole('menuitemradio');
    expect(rows.length).toBeGreaterThan(1);
    for (const row of rows) {
      expect(row.className).toContain('phone:min-h-11');
      expect(row.className).toContain('tablet:min-h-11');
    }
  });
  beforeEach(() => start(diverter(CARGO_DIVERTER, { diverterCargo: { left: 'Road' } })));

  it('offers "any type" and every cargo setting, the current one checked', () => {
    render(<DiverterScreenMenu placementId="d" screen={{ cell: 0, way: 'left' }} at={{ x: 10, y: 10 }} onClose={vi.fn()} />);
    expect(screen.getByRole('menu', { name: 'Diverter screens, Left' })).toBeTruthy();
    expect(screen.getAllByRole('menuitemradio')).toHaveLength(7);
    expect(screen.getByRole('menuitemradio', { name: 'Road' }).getAttribute('aria-checked')).toBe('true');
  });

  it('sets the type picked as one undo step, then closes', () => {
    const onClose = vi.fn();
    render(<DiverterScreenMenu placementId="d" screen={{ cell: 0, way: 'forward' }} at={{ x: 10, y: 10 }} onClose={onClose} />);
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Rail' }));
    expect(placed().diverterCargo).toEqual({ left: 'Road', forward: 'Rail' });
    expect(onClose).toHaveBeenCalled();
    useEditor.getState().undo();
    expect(placed().diverterCargo).toEqual({ left: 'Road' });
  });

  it('sets a country on a country diverter screen', () => {
    start(diverter(COUNTRY_DIVERTER));
    render(<DiverterScreenMenu placementId="d" screen={{ cell: 2, way: 'right' }} at={{ x: 10, y: 10 }} onClose={vi.fn()} />);
    expect(screen.getByRole('menu', { name: 'Cell 3, Right' })).toBeTruthy();
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Molland' }));
    expect(placed().diverterCountries).toEqual([{}, {}, { right: 'Molland' }]);
  });

  it('puts the keyboard on the option the screen shows, "any type" when unset', () => {
    render(<DiverterScreenMenu placementId="d" screen={{ cell: 0, way: 'right' }} at={{ x: 10, y: 10 }} onClose={vi.fn()} />);
    expect(document.activeElement?.textContent).toBe('Any type');
    cleanup();
    render(<DiverterScreenMenu placementId="d" screen={{ cell: 0, way: 'left' }} at={{ x: 10, y: 10 }} onClose={vi.fn()} />);
    expect(document.activeElement?.textContent).toBe('Road');
  });
});

describe('closing the screen menu on a phone', () => {
  beforeEach(() => start(diverter(CARGO_DIVERTER, { diverterCargo: { left: 'Road' } })));

  it('closes on a tap elsewhere', () => {
    const onClose = vi.fn();
    render(<DiverterScreenMenu placementId="d" screen={{ cell: 0, way: 'left' }} at={{ x: 10, y: 10 }} onClose={onClose} />);
    fireEvent.pointerDown(document.body);
    expect(onClose).toHaveBeenCalled();
  });
});
