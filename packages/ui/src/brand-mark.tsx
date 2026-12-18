import { Image, StyleSheet, View } from 'react-native';
import { useColors } from './theme';

// The mascot's body, its eyes cut out (transparent): a tint colours the body only.
const BODY = require('../assets/mascot-body.png');
// The eyes alone, white and opaque: drawn under the body, so the eyes read as white, not as the screen.
const EYES = require('../assets/mascot-eyes.png');

/**
 * The Artemis mascot: on the loading screen, the sign-in screen and the empty chat. Its body takes
 * `tint` (a project's colour), the primary otherwise; its eyes are white whatever is behind it.
 */
export function BrandMark({ size = 120, tint }: { size?: number; tint?: string }) {
  const colors = useColors();
  return (
    <View style={{ width: size, height: size }} accessibilityLabel="Artemis" accessible>
      <Image source={EYES} style={[StyleSheet.absoluteFill, styles.image]} resizeMode="contain" />
      <Image
        source={BODY}
        style={[StyleSheet.absoluteFill, styles.image, { tintColor: tint ?? colors.accent }]}
        resizeMode="contain"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  image: { width: '100%', height: '100%' },
});
