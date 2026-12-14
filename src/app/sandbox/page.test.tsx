// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { useEditor } from '@/store/editor';
import SandboxPage, { metadata } from './page';

afterEach(cleanup);

// jsdom has no layout: the floor's grid snapping (FloorPage) only needs the observer to exist.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;

describe('the sandbox page', () => {
  it('is the canonical /sandbox and names the game and the mode in its title', () => {
    expect(metadata.alternates?.canonical).toBe('/sandbox');
    expect(String(metadata.title)).toMatch(/^Parcel Simulator sandbox/);
  });

  it('has one heading level 1 and links to the editor', () => {
    render(<SandboxPage />);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('link', { name: /plan a sandbox warehouse/i }).getAttribute('href')).toBe('/editor');
  });

  it('quotes the rules the editor applies and the editor\'s own labels', () => {
    render(<SandboxPage />);
    expect(screen.getByText(/from 10 to 80 cells each way, in steps of 5/)).toBeTruthy();
    expect(screen.getByText(/allows 10 import doors at most/)).toBeTruthy();
    expect(screen.getByText(/Pick “Workshop \(sandbox\)” in the warehouse list/)).toBeTruthy();
  });

  it('shows the reader\'s language', () => {
    render(<SandboxPage />);
    act(() => useEditor.getState().setLocale('fr'));
    expect(screen.getByText(/Choisis « Atelier \(sandbox\) »/)).toBeTruthy();
    act(() => useEditor.getState().setLocale('de'));
    expect(screen.getByText(/Wähle „Werkstatt \(Sandbox\)“/)).toBeTruthy();
    act(() => useEditor.getState().setLocale('en'));
  });

  it('says it is not official, and uses no em dash', () => {
    const { container } = render(<SandboxPage />);
    const text = container.textContent ?? '';
    expect(text).toMatch(/not affiliated with the developers of Parcel Simulator/);
    expect(text).not.toContain('—');
  });
});
