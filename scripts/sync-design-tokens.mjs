#!/usr/bin/env node
/*
 * Copies the design system's tokens from the SDK's `@ismou-workspace/ui` into the apps'
 * (`packages/ui-native/src/theme/design-tokens.ts`): its colours (OKLCH in `styles.css`, turned
 * into the hex React Native draws), its radii, the app marks, the file icons and the mascot.
 *
 *   node scripts/sync-design-tokens.mjs [path of the SDK's packages/ui/src]
 *
 * The path defaults to the SDK's checkout beside this repository (`../sdk/packages/ui/src`).
 * Run it after the design system changes, and commit what it writes.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ui = resolve(process.argv[2] ?? join(root, '..', 'sdk', 'packages', 'ui', 'src'));
const output = join(root, 'packages', 'ui-native', 'src', 'theme', 'design-tokens.ts');

const css = readFileSync(join(ui, 'styles.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const { APP_BRANDS, GLYPH_SCALE, MARK_TILE_RADIUS } = await import(
  pathToFileURL(join(ui, 'brand', 'app-brands.ts')).href
);
const { FILE_ICON_DEFINITIONS } = await import(
  pathToFileURL(join(ui, 'brand', 'kind-icons.ts')).href
);
const mascot = JSON.parse(readFileSync(join(ui, 'mascot', 'mascot.definition.json'), 'utf8'));
const version = JSON.parse(readFileSync(join(ui, '..', 'package.json'), 'utf8')).version;

/* ---- CSS ---- */

/** The custom properties of the first block whose selector list holds `selector`. */
function block(selector) {
  const pattern = /([^{};]+)\{([^{}]*)\}/g;
  for (const [, selectors, body] of css.matchAll(pattern)) {
    if (selectors.split(',').some((it) => it.trim() === selector)) {
      return Object.fromEntries(
        [...body.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [
          name,
          value.trim(),
        ]),
      );
    }
  }
  throw new Error(`No block for ${selector} in styles.css`);
}

const rootTokens = block(':root');
const theme = (() => {
  const start = css.indexOf('@theme inline {');
  const body = css.slice(start, css.indexOf('\n}', start));
  return Object.fromEntries(
    [...body.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value.trim()]),
  );
})();

/* ---- OKLCH ---- */

/** `oklch(L C H)` or `oklch(L C H / A)`: its numbers. */
function parseOklch(value) {
  const match = /^oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*(?:\/\s*([\d.]+)(%?))?\s*\)$/.exec(
    value,
  );
  if (!match) throw new Error(`Not an absolute oklch(): ${value}`);
  const alpha = match[4] === undefined ? 1 : Number(match[4]) / (match[5] ? 100 : 1);
  return { l: Number(match[1]), c: Number(match[2]), h: Number(match[3]), alpha };
}

/** OKLCH to sRGB (Björn Ottosson's matrices), clipped to the screen's gamut. */
function toRgb({ l, c, h }) {
  const a = c * Math.cos((h * Math.PI) / 180);
  const b = c * Math.sin((h * Math.PI) / 180);
  const l_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s_ = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const linear = [
    4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
  ];
  return linear.map((x) => {
    const v = x <= 0.0031308 ? 12.92 * x : 1.055 * Math.max(x, 0) ** (1 / 2.4) - 0.055;
    return Math.round(Math.min(1, Math.max(0, v)) * 255);
  });
}

function hex(oklch) {
  const rgb = toRgb(oklch);
  if (oklch.alpha >= 1) return `#${rgb.map((it) => it.toString(16).padStart(2, '0')).join('')}`;
  return `rgba(${rgb.join(', ')}, ${Number(oklch.alpha.toFixed(3))})`;
}

/** A token's value as OKLCH: absolute, or relative to another token (`oklch(from var(--x) …)`). */
function resolveToken(tokens, name, primary) {
  let value = tokens[name];
  if (value === undefined) throw new Error(`No --${name}`);
  const alias = /^var\(--([\w-]+)\)$/.exec(value);
  if (alias) return resolveToken(tokens, alias[1], primary);
  const relative =
    /^oklch\(from var\(--([\w-]+)\)\s+(\S+)\s+(\S+)\s+(\S+)\s*(?:\/\s*([\d.]+)(%?))?\s*\)$/.exec(
      value,
    );
  if (relative) {
    const base = relative[1] === 'primary' ? primary : resolveToken(tokens, relative[1], primary);
    const pick = (term, key) => (term === key ? base[key] : Number(term));
    value = {
      l: pick(relative[2], 'l'),
      c: pick(relative[3], 'c'),
      h: pick(relative[4], 'h'),
      alpha: relative[5] === undefined ? 1 : Number(relative[5]) / (relative[6] ? 100 : 1),
    };
    return value;
  }
  return parseOklch(value);
}

const color = (name, primary) => hex(resolveToken(rootTokens, name, primary));

/* ---- Tokens ---- */

const PALETTE = ['blue', 'cyan', 'green', 'violet', 'pink', 'yellow', 'orange', 'red'];

const palette = Object.fromEntries(
  PALETTE.map((name) => {
    const primary = resolveToken(rootTokens, name);
    const own = block(`[data-primary="${name}"]`);
    // The canvas and its two washes (`canvas-wash` in styles.css), in this colour.
    const wash = (l, c, turn, opacity) => ({
      color: hex({ l, c, h: primary.h + turn, alpha: 1 }),
      opacity,
    });
    return [
      name,
      {
        solid: hex(primary),
        light: color(`${name}-light`),
        dark: color(`${name}-dark`),
        soft: color(`${name}-soft`),
        foreground: color(`${name}-foreground`),
        deep: color(`${name}-deep`),
        onSolid: hex(parseOklch(own['primary-foreground'])),
        canvas: color('background', primary),
        washEnd: wash(0.88, 0.08, 0, 0.45),
        washStart: wash(0.9, 0.07, 35, 0.4),
      },
    ];
  }),
);

const NEUTRALS = {
  foreground: 'foreground',
  card: 'card',
  popover: 'popover',
  popoverForeground: 'popover-foreground',
  secondary: 'secondary',
  secondaryForeground: 'secondary-foreground',
  muted: 'muted',
  mutedForeground: 'muted-foreground',
  accent: 'accent',
  accentForeground: 'accent-foreground',
  border: 'border',
  input: 'input',
  panel: 'panel',
  sidebarForeground: 'sidebar-foreground',
  sidebarAccent: 'sidebar-accent',
  sidebarAccentForeground: 'sidebar-accent-foreground',
};
const neutrals = Object.fromEntries(
  Object.entries(NEUTRALS).map(([key, name]) => [key, color(name, palette.blue)]),
);

const rem = (value) => Math.round(Number.parseFloat(value) * 16);
const radii = {
  sm: rem(theme['radius-sm']),
  md: rem(theme['radius-md']),
  lg: rem(theme['radius-lg']),
  xl: rem(theme['radius-xl']),
  '2xl': rem(theme['radius-2xl']),
  '3xl': rem(theme['radius-3xl']),
};
const markRadius = Number.parseFloat(theme['radius-mark']) / 100;

const marks = Object.fromEntries(
  Object.entries(APP_BRANDS)
    .filter(([, brand]) => 'glyph' in brand)
    .map(([id, brand]) => [id, { title: brand.title, primary: brand.primary, glyph: brand.glyph }]),
);

const fileIcons = Object.fromEntries(
  Object.entries(FILE_ICON_DEFINITIONS).map(([id, icon]) => [
    id,
    { title: icon.title, color: icon.color, glyph: icon.glyph },
  ]),
);

/* ---- Output ---- */

const json = (value) => JSON.stringify(value, null, 2);

writeFileSync(
  output,
  `// GENERATED by scripts/sync-design-tokens.mjs from @ismou-workspace/ui ${version} (the SDK's
// packages/ui/src: styles.css, brand/app-brands.ts, brand/kind-icons.ts, mascot/). Do not edit by hand:
// change the design system in the SDK, then run the script again.

/** The palette: each colour's shades, its canvas and the two washes of that canvas. */
export const PALETTE = ${json(palette)} as const;

export type PaletteColor = keyof typeof PALETTE;

/** The colours every app shares: ink, surfaces, lines, and the veils of hovered and chosen things. */
export const NEUTRALS = ${json(neutrals)} as const;

/** The radius steps (\`rounded-*\`), in density-independent pixels. */
export const RADII = ${json(radii)} as const;

/** A mark's corner (\`rounded-mark\`), as a share of its side. */
export const MARK_RADIUS = ${markRadius};

/** A mark's tile on its 24px grid: its corner, and how much of it the glyph spans. */
export const MARK_TILE = { radius: ${MARK_TILE_RADIUS}, glyphScale: ${GLYPH_SCALE} } as const;

/** The apps' marks: a white glyph (SVG on a 24px grid) on a tile of the app's primary. */
export const APP_MARKS = ${json(marks)} as const;

export type AppMarkName = keyof typeof APP_MARKS;

/** The files' icons: a white glyph (SVG on a 24px grid) on a tile of the kind's colour. */
export const FILE_ICONS = ${json(fileIcons)} as const;

export type FileIconName = keyof typeof FILE_ICONS;

/**
 * The mascot (open-bot-avatar's definition): its body, a path on a 100px grid, and where its
 * eyes sit (their centre, the distance between them, their size).
 */
export const MASCOT = ${json({ body: mascot.body.path, eyes: mascot.eyes })} as const;
`,
);

// In the repository's style, as any other file.
execFileSync(
  process.execPath,
  [join(root, 'node_modules', '@biomejs', 'biome', 'bin', 'biome'), 'format', '--write', output],
  { stdio: 'ignore' },
);

process.stdout.write(`Wrote ${output} from @ismou-workspace/ui ${version}\n`);
