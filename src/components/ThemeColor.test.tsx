// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, cleanup, act } from '@testing-library/react';
import ThemeColor from './ThemeColor';

afterEach(() => {
  cleanup();
  document.head.querySelectorAll('meta[name="theme-color"]').forEach((meta) => meta.remove());
  delete document.documentElement.dataset.theme;
});

const barColour = () => document.head.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.content;

/** MutationObserver callbacks run as microtasks. */
async function switchTheme(theme: string) {
  await act(async () => { document.documentElement.dataset.theme = theme; });
}

describe('ThemeColor', () => {
  it('paints the phone status bar like the top bar of the theme in use', () => {
    document.documentElement.dataset.theme = 'light';
    render(<ThemeColor />);
    expect(barColour()).toBe('#ffffff');
  });

  it('follows a change of theme', async () => {
    document.documentElement.dataset.theme = 'light';
    render(<ThemeColor />);
    await switchTheme('dark');
    expect(barColour()).toBe('#171a20');
    expect(document.head.querySelectorAll('meta[name="theme-color"]')).toHaveLength(1);
  });
});
