// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { GalleryEntry } from '@/core/gallery';
import Gallery from './Gallery';
import { rememberMine } from './gallery-mine';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); window.localStorage.clear(); });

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

  it('says the address is recorded before a report or a withdrawal', () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
    rememberMine({ id: 'mine', token: 'secret', title: 'Mon plan' });
    render(<Gallery initial={[entry]} now={0} />);
    const note = /IP address is recorded.*within 60 days/;
    expect(screen.queryByText(note)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Report' }));
    expect(screen.getByText(note)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByText(note)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Withdraw' }));
    expect(screen.getByText(note)).toBeTruthy();
  });

  /** The list never answers; the translate route answers `translate`, or 503. */
  const routes = (translate?: unknown) => vi.fn((url: string) => {
    if (url.includes('/translate?')) {
      return Promise.resolve(translate ? Response.json(translate) : new Response('no translator', { status: 503 }));
    }
    return new Promise(() => {});
  });

  it('renders the Google Translate link until the script runs', async () => {
    vi.stubGlobal('fetch', routes());
    const { renderToString } = await import('react-dom/server');
    const html = renderToString(<Gallery initial={[entry]} now={0} />);
    expect(html).toContain('href="https://translate.google.com/?sl=auto&amp;tl=en&amp;text=Tri+compact%0A%0ADeux+lignes');
  });

  it('replaces the title and description with the server\'s translation, only on demand, and back', async () => {
    const fetchMock = routes({ kind: 'translated', text: { title: 'Compact sorting', description: 'Two lines' } });
    vi.stubGlobal('fetch', fetchMock);
    render(<Gallery initial={[entry]} now={0} />);
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('/translate?'))).toBe(false);

    fireEvent.click(await screen.findByRole('button', { name: 'Translate' }));
    expect(await screen.findByRole('heading', { level: 2, name: 'Compact sorting' })).toBeTruthy();
    expect(screen.getByText('Two lines').getAttribute('lang')).toBe('en');
    expect(fetchMock).toHaveBeenCalledWith('/api/gallery/e1/translate?to=en');

    fireEvent.click(screen.getByRole('button', { name: 'Show the original' }));
    expect(screen.getByRole('heading', { level: 2, name: 'Tri compact' })).toBeTruthy();
  });

  it('falls back to the browser\'s own translator when the server has none', async () => {
    vi.stubGlobal('fetch', routes());
    vi.stubGlobal('LanguageDetector', {
      create: async () => ({ detect: async () => [{ detectedLanguage: 'fr', confidence: 0.95 }] }),
    });
    vi.stubGlobal('Translator', {
      availability: async () => 'available',
      create: async () => ({ translate: async (text: string) => `EN ${text}` }),
    });
    render(<Gallery initial={[entry]} now={0} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Translate' }));
    expect(await screen.findByRole('heading', { level: 2, name: 'EN Tri compact' })).toBeTruthy();
  });

  it('opens Google when neither the server nor the browser can translate', async () => {
    vi.stubGlobal('fetch', routes());
    const opened = vi.fn();
    vi.stubGlobal('open', opened);
    render(<Gallery initial={[entry]} now={0} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Translate' }));
    expect(await screen.findByRole('link', { name: 'Translate with Google' })).toBeTruthy();
    expect(opened.mock.calls[0]?.[0]).toContain('https://translate.google.com/');
  });
});
