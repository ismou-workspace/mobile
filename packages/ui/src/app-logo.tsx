import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { SvgUri } from 'react-native-svg';
import { Text } from './text';
import { useColors } from './theme';

/**
 * An app's icon, from its address (an app serves an SVG, sometimes a picture): its initial on a
 * tile while it loads or when it can't be drawn.
 */
export function AppLogo({ uri, name, size = 20 }: { uri?: string; name: string; size?: number }) {
  const colors = useColors();
  // SVG first; a picture when the icon isn't one; the initial when neither draws.
  const [as, setAs] = useState<'svg' | 'image' | 'initial'>(uri ? 'svg' : 'initial');
  const box = { width: size, height: size, borderRadius: size * 0.28 };

  if (uri && as === 'svg') {
    return (
      <View style={box} accessibilityLabel={name}>
        <SvgUri uri={uri} width={size} height={size} onError={() => setAs('image')} />
      </View>
    );
  }
  if (uri && as === 'image') {
    return (
      <Image
        source={{ uri }}
        style={box}
        accessibilityLabel={name}
        onError={() => setAs('initial')}
      />
    );
  }
  return (
    <View
      style={[styles.initial, box, { backgroundColor: colors.surfaceStrong }]}
      accessibilityLabel={name}
    >
      <Text style={[styles.letter, { fontSize: size * 0.55, color: colors.muted }]}>
        {name.trim().charAt(0).toUpperCase()}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  initial: { alignItems: 'center', justifyContent: 'center' },
  letter: { fontWeight: '600' },
});
