import {
  HostGrotesk_400Regular,
  HostGrotesk_500Medium,
  HostGrotesk_600SemiBold,
} from '@expo-google-fonts/host-grotesk';
import { useFonts } from 'expo-font';
import { FAMILIES } from './type-scale';

/** Loads Host Grotesk: `true` once it is ready (the app shows its splash until then). */
export function useHostGrotesk(): boolean {
  const [loaded, failed] = useFonts({
    [FAMILIES.regular]: HostGrotesk_400Regular,
    [FAMILIES.medium]: HostGrotesk_500Medium,
    [FAMILIES.semiBold]: HostGrotesk_600SemiBold,
  });
  // Without it, the system's font does.
  return loaded || failed !== null;
}
