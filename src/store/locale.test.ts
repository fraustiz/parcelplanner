// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { LOCALE_KEY, savedLocale, useEditor } from './editor';

beforeEach(() => {
  window.localStorage.clear();
  useEditor.setState({ locale: 'en' });
});

describe('remembering the language', () => {
  it('writes the choice to localStorage', () => {
    // The saved choice wins over the browser's language on reload.
    useEditor.getState().setLocale('fr');
    expect(window.localStorage.getItem(LOCALE_KEY)).toBe('fr');
  });

  it('writes it to a cookie too, so the server renders the next page in it', () => {
    useEditor.getState().setLocale('de');
    expect(document.cookie).toContain(`${LOCALE_KEY}=de`);
  });

  it('survives a browser that refuses localStorage', () => {
    // Private modes and some embedded browsers throw on write; the toggle must
    // not break the editor.
    const original = window.localStorage.setItem;
    window.localStorage.setItem = () => { throw new Error('denied'); };
    try {
      expect(() => useEditor.getState().setLocale('fr')).not.toThrow();
      expect(useEditor.getState().locale).toBe('fr');
    } finally {
      window.localStorage.setItem = original;
    }
  });

  it('reads back a saved choice, and ignores nonsense', () => {
    window.localStorage.setItem(LOCALE_KEY, 'fr');
    expect(savedLocale()).toBe('fr');
    window.localStorage.setItem(LOCALE_KEY, 'klingon');
    expect(savedLocale()).toBeUndefined();
    window.localStorage.removeItem(LOCALE_KEY);
    expect(savedLocale()).toBeUndefined();
  });
});
