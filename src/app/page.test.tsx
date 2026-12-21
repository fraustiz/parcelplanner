import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Children, isValidElement, type ReactElement, type ReactNode } from 'react';
import type { GalleryEntry } from '@/core/gallery';
import Home from '@/components/Home';
import Page from './page';

const list = vi.fn<() => Promise<GalleryEntry[]>>();
vi.mock('@/server/links', () => ({ galleryStore: { list: () => list() } }));
vi.mock('@/components/Home', () => ({ default: () => null }));
vi.mock('@/components/LegacyLinkRedirect', () => ({ default: () => null }));

const entry = (over: Partial<GalleryEntry>): GalleryEntry => ({
  id: 'abcdefghij', linkId: 'AAAAAAAA', title: 't', description: '', warehouse: 'main',
  objects: 1, cost: 1, createdAt: '2026-12-01T00:00:00.000Z', status: 'approved', votes: 0, copies: 0,
  ...over,
});

/** The entries the page hands to the home page. */
async function shown(): Promise<string[]> {
  const page = (await Page()) as ReactElement<{ children: ReactNode }>;
  const home = Children.toArray(page.props.children)
    .find((child) => isValidElement(child) && child.type === Home) as ReactElement<{ entries: GalleryEntry[] }>;
  return home.props.entries.map((e) => e.id);
}

describe('the home page', () => {
  beforeEach(() => vi.useFakeTimers({ now: Date.parse('2026-12-21T18:30:00.000Z') }));
  afterEach(() => vi.useRealTimers());

  it('leads with the plan with the most points, not the newest', async () => {
    list.mockResolvedValue([
      entry({ id: 'fresh00000', createdAt: '2026-12-21T17:25:00.000Z' }),
      entry({ id: 'liked00000', votes: 3, copies: 167, createdAt: '2026-12-11T15:48:00.000Z' }),
    ]);

    expect(await shown()).toEqual(['liked00000', 'fresh00000']);
  });

  it('counts an opening as two votes, as the gallery\'s All time sort does', async () => {
    list.mockResolvedValue([
      entry({ id: 'voted00000', votes: 5 }),
      entry({ id: 'opened0000', copies: 3 }),
    ]);

    expect(await shown()).toEqual(['opened0000', 'voted00000']);
  });

  it('shows only approved plans, four at most', async () => {
    list.mockResolvedValue([
      entry({ id: 'pending000', votes: 99, status: 'pending' }),
      ...['a', 'b', 'c', 'd', 'e'].map((x, i) => entry({ id: `${x}000000000`, votes: i })),
    ]);

    expect(await shown()).toEqual(['e000000000', 'd000000000', 'c000000000', 'b000000000']);
  });
});
