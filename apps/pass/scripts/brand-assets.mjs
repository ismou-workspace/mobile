// Draws the app's icons and splash from Pass's mark (`assets/mark.svg`, copied from the
// `pass` repository's icon.svg): `node scripts/brand-assets.mjs` from the app. The PNGs are
// committed: run it again when the mark changes.
//
// The suite's brand registry (`@ismou-workspace/ui/brand`) has no `pass` brand yet, so the
// mark comes from the app itself. The tile radius and the glyph scale are the suite's, so the
// icon keeps the same geometry as the other apps' marks.
import { readFileSync, writeFileSync } from 'node:fs';
import { GLYPH_SCALE, MARK_TILE_RADIUS } from '@ismou-workspace/ui/brand';
import { Resvg } from '@resvg/resvg-js';

const mark = readFileSync(new URL('../assets/mark.svg', import.meta.url), 'utf8');
const primary = mark.match(/<rect[^>]*fill="(#[0-9a-fA-F]{3,8})"/)?.[1];
const glyphMarkup = mark.match(/<g transform="translate\([^"]*\)[^"]*">([\s\S]*)<\/g><\/svg>/)?.[1];
if (!primary || !glyphMarkup) {
  console.error('assets/mark.svg: no tile colour or glyph found.');
  process.exit(1);
}
const glyph = (color) => glyphMarkup.replaceAll('#fff', color);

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
// The splash: the mark in the primary, on white.
png('splash.png', centred(primary, 1), 512);
