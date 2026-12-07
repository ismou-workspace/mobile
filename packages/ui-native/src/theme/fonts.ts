import {
  Geist_400Regular,
  Geist_500Medium,
  Geist_600SemiBold,
  Geist_700Bold,
  useFonts,
} from '@expo-google-fonts/geist';

/**
 * Geist, the design system's typeface, by weight. Android picks a weight by family, not by
 * `fontWeight`: a text names the family of its weight.
 */
export const fonts = {
  regular: 'Geist_400Regular',
  medium: 'Geist_500Medium',
  semibold: 'Geist_600SemiBold',
  bold: 'Geist_700Bold',
} as const;

export type FontWeight = keyof typeof fonts;

/** Loads Geist; true once the texts can be drawn (also when loading failed: the system font then). */
export function useDesignFonts(): boolean {
  const [loaded, error] = useFonts({
    Geist_400Regular,
    Geist_500Medium,
    Geist_600SemiBold,
    Geist_700Bold,
  });
  return loaded || error !== null;
}
