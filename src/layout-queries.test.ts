import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DESKTOP_QUERY, PHONE_QUERY } from './layout-queries';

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
