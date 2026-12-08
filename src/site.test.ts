import { describe, expect, it } from 'vitest';
import { OPEN_GRAPH_BASE } from './site';

describe('the shared Open Graph fields', () => {
  it('carry no picture, which would replace a shared plan\'s own (src/app/s/[id]/opengraph-image.tsx)', () => {
    expect('images' in OPEN_GRAPH_BASE).toBe(false);
  });

  it('name every language the site speaks', () => {
    expect([OPEN_GRAPH_BASE.locale, ...OPEN_GRAPH_BASE.alternateLocale]).toEqual(['en_US', 'fr_FR', 'de_DE']);
  });
});
