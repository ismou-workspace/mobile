// Draws an app's icons and splash from the suite's icon of it (`@ismou-workspace/ui/brand`), into
// its `assets/`. Each app runs it as `pnpm brand-assets`; the PNGs are committed.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { appIconLayers, appIconSvg } from '@ismou-workspace/ui/brand';
import { Resvg } from '@resvg/resvg-js';

/** resvg reads no webp: Artemis's picture is given as the mascot's PNG. */
const artemis = readFileSync(
  createRequire(import.meta.url).resolve('@ismou-workspace/mascot/artemis.png'),
);
const body = `data:image/png;base64,${artemis.toString('base64')}`;

/** @param {import('@ismou-workspace/ui/brand').AppIconId} id */
export function drawBrandAssets(id, assets) {
  const png = (file, svg, width = 1024) => {
    const image = new Resvg(svg, { fitTo: { mode: 'width', value: width } }).render();
    writeFileSync(new URL(file, assets), image.asPng());
  };
  // The launcher's icon where Android has no adaptive one, and the splash's: the rounded tile.
  const tile = appIconSvg(id).replace(/data:image\/webp;base64,[^"']+/g, body);
  const layers = appIconLayers(id, { body });
  png('icon.png', tile);
  png('splash.png', tile, 512);
  png('adaptive-icon.png', layers.foreground);
  png('adaptive-background.png', layers.background);
  png('monochrome-icon.png', layers.monochrome);
}
