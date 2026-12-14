import { APP_BRANDS, PALETTE_HEX } from '@ismou-workspace/ui/brand';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { Text } from './text';

/** The core's primary and its mark: the same on every app, whatever the app's own colour. */
const CORE_BLUE = PALETTE_HEX[APP_BRANDS.core.primary];
const CORE_GLYPH = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${APP_BRANDS.core.glyph}</svg>`;

/**
 * "Sign in with Ismou": a pill in the core's blue with the core's mark, across its container.
 * It is the one way into the Ismou account, so it looks the same in every app; what it does is
 * open the Ismou app.
 */
export function SignInWithIsmouButton({
  label,
  onPress,
  busy = false,
}: {
  label: string;
  onPress: () => void;
  busy?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      accessibilityRole="button"
      accessibilityState={{ disabled: busy, busy }}
      android_ripple={{ color: 'rgba(255,255,255,0.25)' }}
      style={[styles.button, busy && styles.busy]}
    >
      {busy ? (
        <ActivityIndicator color="#ffffff" />
      ) : (
        <View style={styles.content}>
          <SvgXml xml={CORE_GLYPH} width={22} height={22} />
          <Text style={styles.label}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    borderRadius: 999,
    paddingVertical: 14,
    alignItems: 'center',
    overflow: 'hidden',
    backgroundColor: CORE_BLUE,
  },
  busy: { opacity: 0.7 },
  content: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  label: { fontSize: 16, fontWeight: '600', color: '#ffffff' },
});
