import { PALETTE_HEX, type PaletteColor } from '@ismou-workspace/ui/brand';
import { createContext, type ReactNode, useContext, useMemo } from 'react';

/** The colours of a mobile app, by role: neutral greys, and the app's primary. Light only. */
export interface Palette {
  background: string;
  /** Cards, sheets, the drawer. */
  surface: string;
  /** A surface over a surface: chips, pressed rows. */
  surfaceStrong: string;
  border: string;
  text: string;
  muted: string;
  /** The primary: buttons, links, what is selected. */
  accent: string;
  /** Text and icons on the primary. */
  accentText: string;
  danger: string;
  /** The person's message bubble: the primary, with its foreground. */
  user: string;
  onUser: string;
}

/** The palette of an app whose primary is `primary`, one of the suite's (`@ismou-workspace/ui/brand`). */
export function paletteOf(primary: PaletteColor): Palette {
  const accent = PALETTE_HEX[primary];
  return {
    background: '#ffffff',
    surface: '#f5f5f5',
    surfaceStrong: '#f5f5f5',
    border: '#e5e5e5',
    text: '#0a0a0a',
    muted: '#737373',
    accent,
    accentText: '#fafafa',
    danger: '#e7000b',
    user: accent,
    onUser: '#fafafa',
  };
}

const ThemeContext = createContext<Palette>(paletteOf('pink'));

/** Gives the app's primary to everything under it: each app has its own. */
export function ThemeProvider({
  primary,
  children,
}: {
  primary: PaletteColor;
  children: ReactNode;
}) {
  const palette = useMemo(() => paletteOf(primary), [primary]);
  return <ThemeContext.Provider value={palette}>{children}</ThemeContext.Provider>;
}

/** The app's colours. */
export function useColors(): Palette {
  return useContext(ThemeContext);
}

/** The colours of projects (`ProjectColor`), as the mobile apps draw them. */
export const PROJECT_COLOR_HEX = {
  blue: '#3b82f6',
  cyan: '#06b6d4',
  green: '#22c55e',
  violet: '#8b5cf6',
  yellow: '#eab308',
  orange: '#f97316',
  red: '#ef4444',
} as const;

export type ProjectColorName = keyof typeof PROJECT_COLOR_HEX;

/** The colours of agents (`AgentColor`): the suite's palette, the one the web draws them in. */
export const AGENT_COLOR_HEX = {
  blue: PALETTE_HEX.blue,
  cyan: PALETTE_HEX.cyan,
  green: PALETTE_HEX.green,
  violet: PALETTE_HEX.violet,
  yellow: PALETTE_HEX.yellow,
  orange: PALETTE_HEX.orange,
  red: PALETTE_HEX.red,
} as const;

export type AgentColorName = keyof typeof AGENT_COLOR_HEX;
