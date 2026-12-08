// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import type { GalleryEntry } from '@/core/gallery';
import Gallery from './Gallery';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

// jsdom has no layout: the floor's grid snapping (FloorPage) only needs the observer to exist.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;

const entry: GalleryEntry = {
  id: 'e1', linkId: 'abc', title: 'Tri compact', description: 'Deux lignes',
  warehouse: 'main', objects: 12, cost: 4200, createdAt: '2026-12-01T00:00:00Z',
  status: 'approved', votes: 3, copies: 1,
};

describe('the gallery page', () => {
  it('shows the list the server sent, before and even without its own fetch', () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
    render(<Gallery initial={[entry]} now={Date.parse('2026-12-08')} />);
    expect(screen.getByRole('heading', { level: 2, name: 'Tri compact' })).toBeTruthy();
    expect(screen.queryByText(/could not be loaded/)).toBeNull();
  });

  it('sits in the shared frame: one heading level 1, the header and footer links', () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
    render(<Gallery initial={[]} now={0} />);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('link', { name: 'Open the editor' }).getAttribute('href')).toBe('/editor');
    expect(screen.getByRole('link', { name: "What's new" }).getAttribute('href')).toBe('/changelog');
  });
});
