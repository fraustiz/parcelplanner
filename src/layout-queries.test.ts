import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DESKTOP_QUERY, PHONE_LANDSCAPE_QUERY, PHONE_PORTRAIT_QUERY, PHONE_QUERY, TABLET_QUERY } from './layout-queries';

const css = readFileSync(new URL('./app/globals.css', import.meta.url), 'utf8');

describe('the phone and desktop layouts', () => {
  it('are declared in the stylesheet from the same queries the code reads', () => {
    expect(css).toContain(`@custom-variant phone (@media ${PHONE_QUERY});`);
    expect(css).toContain(`@custom-variant desktop (@media ${DESKTOP_QUERY});`);
  });

  it('treat a narrow screen, or a short touch screen, as a phone', () => {
    expect(PHONE_QUERY).toBe('(width < 48rem) or ((height <= 500px) and (pointer: coarse))');
  });

  it('give the desktop layout to everything else', () => {
    expect(DESKTOP_QUERY).toBe('(width >= 48rem) and ((height > 500px) or (not (pointer: coarse)))');
  });
});

describe('the phone orientations', () => {
  it('the portrait and landscape variants use the same queries as JS', () => {
    expect(css).toContain(`@custom-variant phone-portrait (@media ${PHONE_PORTRAIT_QUERY});`);
    expect(css).toContain(`@custom-variant phone-landscape (@media ${PHONE_LANDSCAPE_QUERY});`);
  });

  it('are the phone layout held one way or the other', () => {
    expect(PHONE_PORTRAIT_QUERY).toBe(`(${PHONE_QUERY}) and (orientation: portrait)`);
    expect(PHONE_LANDSCAPE_QUERY).toBe(`(${PHONE_QUERY}) and (orientation: landscape)`);
  });
});

describe('a tablet', () => {
  it('is the desktop layout on a touch-only screen, declared from the same query', () => {
    expect(TABLET_QUERY).toBe(`(${DESKTOP_QUERY}) and (hover: none) and (pointer: coarse)`);
    expect(css).toContain(`@custom-variant tablet (@media ${TABLET_QUERY});`);
  });
});

describe('a roomy menu', () => {
  it('is a variant keyed on data-roomy, for the menu and what it holds', () => {
    expect(css).toContain('@custom-variant roomy (&:where([data-roomy], [data-roomy] *));');
  });
});
