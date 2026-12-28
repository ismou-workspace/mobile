import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { letterOf, markColorIndex } from './item-mark-logic';
import { Text } from './text';
import { colors, radii, tint } from './tokens';
import type { Icon } from './types';

const TINTS = ['blue', 'coral', 'mint', 'butter', 'peach', 'lilac'] as const;

/**
 * A thing that is no person: its picture (a site's icon), its kind's drawing, or its first letter,
 * on a pastel it keeps. Decorative: its title is written beside it.
 */
export function ItemMark({
  title,
  icon: Drawing,
  picture,
  size = 44,
}: {
  title: string;
  icon?: Icon;
  picture?: { uri: string; headers?: Record<string, string> };
  size?: number;
}) {
  // Each is about one address: the letter stays while a picture loads, and when it fails.
  const [loaded, setLoaded] = useState<string>();
  const [failed, setFailed] = useState<string>();
  const usable = picture !== undefined && failed !== picture.uri;
  const shown = usable && loaded === picture.uri;
  const look = tint(TINTS[markColorIndex(title, TINTS.length)] ?? 'blue');
  return (
    <View
      accessible={false}
      style={[
        styles.tile,
        { width: size, height: size, backgroundColor: shown ? colors.white : look.soft },
      ]}
    >
      {shown ? null : Drawing ? (
        <Drawing size={size * 0.5} color={look.ink} />
      ) : (
        <Text style={[styles.letter, { color: look.ink, fontSize: size * 0.4 }]}>
          {letterOf(title)}
        </Text>
      )}
      {usable ? (
        <Image
          key={picture.uri}
          source={picture}
          onLoad={() => setLoaded(picture.uri)}
          onError={() => setFailed(picture.uri)}
          accessibilityIgnoresInvertColors
          resizeMode="contain"
          style={[StyleSheet.absoluteFill, { margin: size * 0.15, opacity: shown ? 1 : 0 }]}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.image,
    overflow: 'hidden',
  },
  letter: { fontWeight: '600' },
});
