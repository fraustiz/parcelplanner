import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * The editor decides phone or desktop layout with the `phone:` and `desktop:` variants
 * (src/layout-queries.ts), never `md:`, which gives landscape phones the desktop layout.
 * Content pages keep `md:`, and so does LocaleMenu, which they share.
 */
const EDITOR_COMPONENTS = [
  'Editor', 'TopBar', 'GridCanvas', 'StatusBar', 'Share', 'Publish', 'Palette', 'Inspector',
  'MobileNotice', 'MobileEmptyState', 'ClearPlan', 'OpenSourceNotice', 'ActionBar', 'PaletteIcon',
];

const withoutComments = (source: string) =>
  source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');

describe('the editor layout', () => {
  it.each(EDITOR_COMPONENTS)('%s decides phone or desktop with phone: and desktop:, not md:', (name) => {
    const source = withoutComments(readFileSync(new URL(`./${name}.tsx`, import.meta.url), 'utf8'));
    expect(source).not.toMatch(/(^|[\s"'`{])(max-)?md:/m);
  });
});
