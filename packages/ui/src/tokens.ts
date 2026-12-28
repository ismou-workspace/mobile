import { TINTS, TOKENS } from '@ismou-workspace/ui/brand';

/** The design system's plain values, shared with the web: `ink`, `grey`, `line`, `mist`… */
export const colors = TOKENS.colors;
export const radii = { box: 28, inner: 20, image: 12, pill: 999 } as const;
export const space = { xs: 4, s: 8, m: 16, l: 28, xl: 56 } as const;
/** `boxShadow` strings, the web's own values. */
export const shadows = TOKENS.shadows;
export type TintName = keyof typeof TINTS;

/** The three values of a tint: `soft`, `base`, `ink`. */
export const tint = (name: TintName) => TINTS[name];

/** The smallest thing a finger touches, though it may look smaller. */
export const TOUCH = 48;
