import sharp from 'sharp';

/**
 * Builds the home-screen icons from the 54 px logo, src/app/icon.png.
 *
 * The logo is pixel art, so it is scaled by a whole number with nearest-neighbour
 * sampling, which keeps every pixel sharp, then centred on opaque white: iOS
 * shows a transparent icon's background as black.
 *
 *   src/app/apple-icon.png    180 px, the iPhone home screen (logo x3)
 *   public/app-icon-192.png   192 px, src/app/manifest.ts (logo x3)
 *   public/app-icon-512.png   512 px, src/app/manifest.ts (logo x9)
 *
 * Not part of `npm run build`, since the logo rarely changes:
 *   node scripts/build-app-icons.mjs
 *
 * sharp is not in package.json: it comes with Next (an optional dependency),
 * as for scripts/build-og-card.mjs. Run `npm i -D sharp` if it is missing.
 */

const LOGO = 'src/app/icon.png';
const ICONS = [
  { file: 'src/app/apple-icon.png', size: 180 },
  { file: 'public/app-icon-192.png', size: 192 },
  { file: 'public/app-icon-512.png', size: 512 },
];

const { width, height } = await sharp(LOGO).metadata();

for (const { file, size } of ICONS) {
  const scale = Math.floor(size / Math.max(width, height));
  const logo = await sharp(LOGO)
    .resize(width * scale, height * scale, { kernel: 'nearest' })
    .toBuffer();
  await sharp({ create: { width: size, height: size, channels: 3, background: '#ffffff' } })
    .composite([{ input: logo, gravity: 'centre' }])
    .removeAlpha()
    .png()
    .toFile(file);
  console.log(`${file}: ${size} px, logo x${scale}`);
}
