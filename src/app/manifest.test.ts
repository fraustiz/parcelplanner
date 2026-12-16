import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import manifest from './manifest';
import { metadata } from './layout';

/** A PNG's width and height, from its IHDR chunk. */
function pngSize(path: string): string {
  const bytes = readFileSync(path);
  return `${bytes.readUInt32BE(16)}x${bytes.readUInt32BE(20)}`;
}

describe('web app manifest', () => {
  it('opens the editor without the browser bars once added to the home screen', () => {
    const m = manifest();
    expect(m.display).toBe('standalone');
    expect(m.start_url).toBe('/editor');
    expect(m.name).toBe('ParcelPlanner');
    // The page behind the top bar (`--page`), until the page sets theme-color.
    expect(m.theme_color).toBe('#0f1115');
  });

  it('lists icons that exist at the sizes it states', () => {
    const icons = manifest().icons ?? [];
    expect(icons.map((icon) => icon.sizes)).toEqual(['192x192', '512x512']);
    for (const icon of icons) {
      const file = join(process.cwd(), 'public', icon.src);
      expect(existsSync(file), icon.src).toBe(true);
      expect(pngSize(file), icon.src).toBe(icon.sizes);
    }
  });

  it('gives iPhones a 180 px home-screen icon with no transparency, which iOS would show black', () => {
    const file = join(process.cwd(), 'src/app/apple-icon.png');
    expect(pngSize(file)).toBe('180x180');
    // Colour type 2 is RGB, with no alpha channel.
    expect(readFileSync(file)[25]).toBe(2);
  });

  it('lets an iPhone open the home-screen icon as an app', () => {
    expect(metadata.other).toMatchObject({ 'apple-mobile-web-app-capable': 'yes' });
    expect(metadata.appleWebApp).toMatchObject({ title: 'ParcelPlanner' });
  });
});
