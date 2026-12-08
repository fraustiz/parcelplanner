// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { useEditor } from '@/store/editor';
import GuidePage, { metadata } from './page';

afterEach(cleanup);

// jsdom has no layout: the floor's grid snapping (FloorPage) only needs the observer to exist.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;

describe('the layout guide page', () => {
  it('is the canonical /guide and names the game in its title', () => {
    expect(metadata.alternates?.canonical).toBe('/guide');
    expect(String(metadata.title)).toMatch(/^Parcel Simulator layout guide/);
  });

  it('has one heading level 1 and links back to the editor', () => {
    render(<GuidePage />);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('link', { name: /open the layout planner/i }).getAttribute('href')).toBe('/editor');
  });

  it('shows figures from the data, not typed-in ones', () => {
    render(<GuidePage />);
    expect(screen.getByText(/All 14 come to \$37,100/)).toBeTruthy();
    expect(screen.getAllByText('$500,000').length).toBeGreaterThan(0);
  });

  it('shows the reader\'s language, with the figures in its format', () => {
    render(<GuidePage />);
    act(() => useEditor.getState().setLocale('de'));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Layout-Guide für Parcel Simulator');
    expect(screen.getByText(/Alle 14 zusammen kosten \$37\.100/)).toBeTruthy();
    act(() => useEditor.getState().setLocale('en'));
  });

  it('says it is not official, and uses no em dash', () => {
    const { container } = render(<GuidePage />);
    const text = container.textContent ?? '';
    expect(text).toMatch(/not affiliated with the developers of Parcel Simulator/);
    expect(text).not.toContain('—');
  });
});
