import { useColorScheme } from 'react-native';

/** The colours of the Ismou apps, light and dark. */
export type Palette = {
  background: string;
  surface: string;
  text: string;
  muted: string;
  border: string;
  primary: string;
  onPrimary: string;
  danger: string;
};

const LIGHT: Palette = {
  background: '#ffffff',
  surface: '#f4f4f5',
  text: '#18181b',
  muted: '#71717a',
  border: '#e4e4e7',
  primary: '#2563eb',
  onPrimary: '#ffffff',
  danger: '#dc2626',
};

const DARK: Palette = {
  background: '#09090b',
  surface: '#18181b',
  text: '#fafafa',
  muted: '#a1a1aa',
  border: '#27272a',
  primary: '#3b82f6',
  onPrimary: '#ffffff',
  danger: '#f87171',
};

export function usePalette(): Palette {
  return useColorScheme() === 'dark' ? DARK : LIGHT;
}

/** Spacing steps, in density-independent pixels. */
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const radius = 12;
