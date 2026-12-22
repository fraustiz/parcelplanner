import sharp from 'sharp';

/**
 * Builds the favicon and the home-screen icons from the two logo drawings.
 *
 * public/logo.svg is the small one, without arrows, which blur below about 40 px.
 * The top bar shows it as is. assets/logo/logo.svg is the full one, centred on
 * opaque white: iOS shows a transparent icon's background as black.
 *
 *   src/app/icon.png           96 px, the favicon (small logo, transparent)
 *   src/app/apple-icon.png    180 px, the iPhone home screen
 *   public/app-icon-192.png   192 px, src/app/manifest.ts
 *   public/app-icon-512.png   512 px, src/app/manifest.ts
 *
 * Not part of `npm run build`, since the logo rarely changes:
 *   node scripts/build-app-icons.mjs
 *
 * sharp is not in package.json: it comes with Next (an optional dependency),
 * as for scripts/build-og-card.mjs. Run `npm i -D sharp` if it is missing.
 */

const SMALL = 'public/logo.svg';
const FULL = 'assets/logo/logo.svg';
const ICONS = [
  { file: 'src/app/apple-icon.png', size: 180 },
  { file: 'public/app-icon-192.png', size: 192 },
  { file: 'public/app-icon-512.png', size: 512 },
];

/** Both drawings are 66 units wide, and sharp reads one unit as one pixel at 72 dpi. */
const render = (svg, size) => sharp(svg, { density: (72 * size) / 66 }).resize(size, size);

await render(SMALL, 96).png().toFile('src/app/icon.png');
console.log('src/app/icon.png: 96 px');

for (const { file, size } of ICONS) {
  const logo = await render(FULL, Math.round(size * 0.84)).png().toBuffer();
  await sharp({ create: { width: size, height: size, channels: 3, background: '#ffffff' } })
    .composite([{ input: logo, gravity: 'centre' }])
    .removeAlpha()
    .png()
    .toFile(file);
  console.log(`${file}: ${size} px`);
}
