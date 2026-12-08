// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { LOCALE_KEY } from '@/store/editor';
import LocaleScript from './LocaleScript';

/** Runs the head script as the browser would, on a page the server rendered in `lang`. */
function run(lang: string) {
  document.documentElement.lang = lang;
  const html = renderToStaticMarkup(<LocaleScript />);
  new Function(html.replace(/^<script>/, '').replace(/<\/script>$/, ''))();
  return document.documentElement.dataset.localePending !== undefined;
}

afterEach(() => {
  delete document.documentElement.dataset.localePending;
  window.localStorage.clear();
});

describe('the language script in the head', () => {
  it('leaves the page alone when nothing is saved: the server chose from the browser', () => {
    expect(run('fr')).toBe(false);
  });

  it('leaves it alone when the saved choice is the page\'s language', () => {
    window.localStorage.setItem(LOCALE_KEY, 'fr');
    expect(run('fr')).toBe(false);
  });

  it('hides it when a choice saved before the cookie differs, and ignores nonsense', () => {
    window.localStorage.setItem(LOCALE_KEY, 'de');
    expect(run('en')).toBe(true);
    delete document.documentElement.dataset.localePending;
    window.localStorage.setItem(LOCALE_KEY, 'klingon');
    expect(run('en')).toBe(false);
  });
});
