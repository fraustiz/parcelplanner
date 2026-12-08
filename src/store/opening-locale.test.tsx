// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { act, render } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { markLocaleApplied, OpeningLocale, useEditor } from './editor';

function Shown() {
  return <span>{useEditor((s) => s.locale)}</span>;
}

const page = (
  <OpeningLocale.Provider value="fr">
    <Shown />
  </OpeningLocale.Provider>
);

// One file, in order: the switch to the store happens once per page load.
describe('the language a page opens in', () => {
  it('is the server\'s, on the server and in the browser\'s first render, without writing the shared store', () => {
    expect(renderToString(page)).toContain('fr');
    const { container, unmount } = render(page);
    expect(container.textContent).toBe('fr');
    expect(useEditor.getState().locale).toBe('en');
    unmount();
  });

  it('gives way to the store once the visitor\'s language is applied', () => {
    const { container } = render(page);
    act(() => {
      markLocaleApplied();
      useEditor.getState().setLocale('de');
    });
    expect(container.textContent).toBe('de');
  });
});
