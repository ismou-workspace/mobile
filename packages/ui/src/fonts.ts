import {
  Geist_400Regular,
  Geist_500Medium,
  Geist_600SemiBold,
  Geist_700Bold,
} from '@expo-google-fonts/geist';
import { useFonts } from 'expo-font';
import type { TextStyle } from 'react-native';

/** Geist, as the web's: one family per weight, as Android needs them. */
const GEIST = {
  regular: 'Geist_400Regular',
  medium: 'Geist_500Medium',
  semiBold: 'Geist_600SemiBold',
  bold: 'Geist_700Bold',
} as const;

/** Loads Geist's weights: `true` once they are ready (the app shows its splash until then). */
export function useGeist(): boolean {
  const [loaded, failed] = useFonts({
    [GEIST.regular]: Geist_400Regular,
    [GEIST.medium]: Geist_500Medium,
    [GEIST.semiBold]: Geist_600SemiBold,
    [GEIST.bold]: Geist_700Bold,
  });
  // Without it, the system's font does.
  return loaded || failed !== null;
}

/** The family of Geist drawing a weight (`fontWeight`). */
export function geistFamily(weight: TextStyle['fontWeight']): string {
  switch (String(weight ?? '400')) {
    case '500':
    case 'medium':
      return GEIST.medium;
    case '600':
    case 'semibold':
      return GEIST.semiBold;
    case '700':
    case '800':
    case '900':
    case 'bold':
    case 'heavy':
    case 'black':
      return GEIST.bold;
    default:
      return GEIST.regular;
  }
}
