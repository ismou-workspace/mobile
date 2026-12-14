import { Image } from 'react-native';
import { useColors } from './theme';

// The mascot with its eyes cut out (transparent): a tint colours its body, the eyes show what is behind.
const BODY = require('../assets/mascot-body.png');

/**
 * The Artemis mascot: on the loading screen, the sign-in screen and the empty chat. Its body takes
 * `tint` (a project's colour), the primary otherwise.
 */
export function BrandMark({ size = 120, tint }: { size?: number; tint?: string }) {
  const colors = useColors();
  return (
    <Image
      source={BODY}
      style={{ width: size, height: size, tintColor: tint ?? colors.accent }}
      accessibilityLabel="Artemis"
      resizeMode="contain"
    />
  );
}
