// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, cleanup, act } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import ThemeColor from './ThemeColor';
import { PAGE } from '@/theme-page';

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
  it('paints the phone status bar like the page behind the top bar, in the theme in use', () => {
    document.documentElement.dataset.theme = 'light';
    render(<ThemeColor />);
    expect(barColour()).toBe('#f6f7f9');
  });

  it('follows a change of theme', async () => {
    document.documentElement.dataset.theme = 'light';
    render(<ThemeColor />);
    await switchTheme('dark');
    expect(barColour()).toBe('#0f1115');
    expect(document.head.querySelectorAll('meta[name="theme-color"]')).toHaveLength(1);
  });

  it('uses the --page of src/app/globals.css, so a new page colour reaches the status bar', () => {
    const css = readFileSync(join(process.cwd(), 'src/app/globals.css'), 'utf8');
    const page = (block: string) => css.slice(css.indexOf(block)).match(/--page:\s*(#[0-9a-f]+)/i)![1];
    expect(PAGE.dark).toBe(page(':root {'));
    expect(PAGE.light).toBe(page(":root[data-theme='light'] {"));
  });
});
