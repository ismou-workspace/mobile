import { createContext, type ReactNode, useContext, useMemo } from 'react';
import { NEUTRALS, PALETTE, type PaletteColor, RADII } from './design-tokens';

export type { PaletteColor };

/** One of the canvas's two washes: a colour of the primary's hue, faint. */
export type Wash = { color: string; opacity: number };

/** A palette colour's shades (styles.css: `--<c>`, `-light`, `-dark`, `-soft`, `-foreground`, `-deep`). */
export type Shades = {
  /** The solid colour: fills, icons. */
  solid: string;
  light: string;
  dark: string;
  /** A pale tint, for backgrounds (alerts, badges, a selected row). */
  soft: string;
  /** Readable text on the tint or on white. */
  foreground: string;
  /** A deep, quiet version, for large painted surfaces. */
  deep: string;
  /** Text and icons on the solid colour. */
  onSolid: string;
  /** The page's canvas when this is the app's primary: mostly grey, a little of it. */
  canvas: string;
  /** The canvas's washes: far in its top end corner, and in its bottom start corner. */
  washEnd: Wash;
  washStart: Wash;
};

/** The colours every app shares: ink, surfaces, lines, veils. */
export type Ink = { [Name in keyof typeof NEUTRALS]: string };

/** The semantic tones, the same in every app: info, success, warning, danger. */
export type Tone = 'info' | 'success' | 'warning' | 'danger';

const TONES: Record<Tone, PaletteColor> = {
  info: 'blue',
  success: 'green',
  warning: 'yellow',
  danger: 'red',
};

const palette = PALETTE as Record<PaletteColor, Shades>;

export type Theme = {
  /** The app's own colour: flat, used sparingly (primary buttons, what is current, its mark). */
  primary: Shades;
  ink: Ink;
  /** A semantic tone's shades. */
  tone: (tone: Tone) => Shades;
  /** Any colour of the palette. */
  palette: Record<PaletteColor, Shades>;
};

function themeOf(primary: PaletteColor): Theme {
  return {
    primary: palette[primary],
    ink: NEUTRALS,
    tone: (tone) => palette[TONES[tone]],
    palette,
  };
}

const ThemeContext = createContext<Theme>(themeOf('blue'));

/** Gives the screens below the app's primary (blue when absent). The interface is light only, as on the web. */
export function ThemeProvider({
  primary,
  children,
}: {
  primary: PaletteColor;
  children: ReactNode;
}) {
  const theme = useMemo(() => themeOf(primary), [primary]);
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  return useContext(ThemeContext);
}

/**
 * The one gap scale, between components (they set no margins around themselves): a title and its
 * subtitle (xs), controls of one group (sm), the blocks of a section (md), the sections of a panel
 * (lg), the regions of a page (xl).
 */
export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;

export type Space = keyof typeof space;

/** The content's horizontal margin on a phone (the web's frame gutter under `md`). */
export const gutter = 16;

/**
 * The radius steps (styles.css): `sm` small marks, `md` controls, `lg` rows, `xl` surfaces
 * (sheets, dialogs, cards, the FAB), `2xl` panels. A one-line control is a `pill`.
 */
export const radius = { ...RADII, pill: 999 } as const;

/** The scrim under sheets and dialogs: a translucent veil of the ink. */
export const scrim = 'rgba(13, 17, 27, 0.4)';
