// Draws the app's icons and splash from Artemis's mark in the suite's design system
// (`@ismou-workspace/ui/brand`): `node scripts/brand-assets.mjs` from the app. The PNGs are
// committed: run it again when the mark changes.
import { writeFileSync } from 'node:fs';
import { APP_BRANDS, GLYPH_SCALE, MARK_TILE_RADIUS, PALETTE_HEX } from '@ismou-workspace/ui/brand';
import { Resvg } from '@resvg/resvg-js';

const brand = APP_BRANDS.artemis;
const primary = PALETTE_HEX[brand.primary];
const glyph = (color) => brand.glyph.replaceAll('#fff', color);

/** The glyph, `scale` of a 24-unit square, centred. */
const centred = (color, scale) =>
  `<g transform="translate(${12 - 12 * scale} ${12 - 12 * scale}) scale(${scale})">${glyph(color)}</g>`;

const svg = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${body}</svg>`;

const png = (file, body, size = 1024) => {
  const image = new Resvg(svg(body), { fitTo: { mode: 'width', value: size } }).render();
  writeFileSync(new URL(`../assets/${file}`, import.meta.url), image.asPng());
};

// The launcher's icon where Android has no adaptive one: the web's tile.
png(
  'icon.png',
  `<rect width="24" height="24" rx="${MARK_TILE_RADIUS}" fill="${primary}"/>${centred('#fff', GLYPH_SCALE)}`,
);
// Adaptive icons show the middle two thirds of their layers (the rest is cropped by the mask).
png('adaptive-icon.png', centred('#fff', GLYPH_SCALE * 0.6));
png('monochrome-icon.png', centred('#fff', GLYPH_SCALE * 0.6));
// The splash: the mascot in the primary, on white.
png('splash.png', centred(primary, 1), 512);
