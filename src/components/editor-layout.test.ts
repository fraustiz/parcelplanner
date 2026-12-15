import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PHONE_QUERY } from '../layout-queries';

/**
 * The editor decides phone or desktop layout with the `phone:` and `desktop:` variants
 * (src/layout-queries.ts), never `md:`, which gives landscape phones the desktop layout.
 * Content pages keep `md:`, and so does LocaleMenu, which they share.
 */
const EDITOR_COMPONENTS = [
  'Editor', 'TopBar', 'GridCanvas', 'StatusBar', 'Share', 'Publish', 'Palette', 'Inspector',
  'ClearPlan', 'OpenSourceNotice', 'ActionBar', 'PaletteIcon',
];

const withoutComments = (source: string) =>
  source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');

describe('the editor layout', () => {
  it.each(EDITOR_COMPONENTS)('%s decides phone or desktop with phone: and desktop:, not md:', (name) => {
    const source = withoutComments(readFileSync(new URL(`./${name}.tsx`, import.meta.url), 'utf8'));
    expect(source).not.toMatch(/(^|[\s"'`{])(max-)?md:/m);
  });
});

describe('fields on a phone', () => {
  it('phone fields and selects are 16 px, outside any layer', () => {
    const css = readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8');
    const marker = css.indexOf('/* unlayered: beats utilities */');
    expect(marker).toBeGreaterThan(-1);
    // Every @layer block opened before the rule is closed before it.
    const before = css.slice(0, marker);
    let depth = 0;
    for (const ch of before) {
      if (ch === '{') depth += 1;
      if (ch === '}') depth -= 1;
    }
    expect(depth).toBe(0);
    const rule = css.slice(marker);
    // The same query as the phone variant, so the two never drift apart.
    expect(rule).toContain(`@media ${PHONE_QUERY} {`);
    expect(rule).toMatch(/\{\s*input:not\(\[type="checkbox"\]\):not\(\[type="radio"\]\):not\(\[type="range"\]\),\s*select,\s*textarea \{\s*font-size: 16px;/);
  });
});
