import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { letterOf, markColorIndex } from './letter-mark-logic';
import { Text } from './text';
import { PROJECT_COLOR_HEX, useColors } from './theme';

/** A picture to draw in the tile: its address, and the headers it needs (the app's own pictures). */
export interface MarkPicture {
  uri: string;
  headers?: Record<string, string>;
}

/** The tile's colours: the suite's project colours, yellow left out (too light under the letter). */
const TILE_COLORS = [
  PROJECT_COLOR_HEX.blue,
  PROJECT_COLOR_HEX.cyan,
  PROJECT_COLOR_HEX.green,
  PROJECT_COLOR_HEX.violet,
  PROJECT_COLOR_HEX.orange,
  PROJECT_COLOR_HEX.red,
];

/**
 * The first letter of an item's title on a tile: a round or square tile, its colour chosen from the
 * title, so an item keeps its colour. With a `picture` (an item's site icon), the picture fills the tile
 * on a white ground; the letter stays while it loads, and when it fails. Decorative: the title is
 * written next to it.
 */
export function LetterMark({
  title,
  size = 40,
  shape = 'round',
  picture,
}: {
  title: string;
  size?: number;
  shape?: 'round' | 'square';
  picture?: MarkPicture;
}) {
  const colors = useColors();
  // The address whose picture has loaded, and the one that failed: each is only about its own address.
  const [loadedUri, setLoadedUri] = useState<string>();
  const [failedUri, setFailedUri] = useState<string>();
  const uri = picture?.uri;
  const pictureUsable = picture !== undefined && failedUri !== uri;
  const showPicture = pictureUsable && loadedUri === uri;
  const background = TILE_COLORS[markColorIndex(title, TILE_COLORS.length)];
  return (
    <View
      accessible={false}
      style={[
        styles.tile,
        {
          width: size,
          height: size,
          borderRadius: shape === 'round' ? size / 2 : size * 0.25,
          backgroundColor: showPicture ? colors.surface : background,
        },
      ]}
    >
      {showPicture ? null : (
        <Text style={[styles.letter, { color: colors.accentText, fontSize: size * 0.45 }]}>
          {letterOf(title)}
        </Text>
      )}
      {pictureUsable ? (
        // Drawn over the letter, hidden until it has loaded: the letter shows while it loads, and when it fails.
        <Image
          key={uri}
          source={picture}
          onLoad={() => setLoadedUri(uri)}
          onError={() => setFailedUri(uri)}
          accessibilityIgnoresInvertColors
          resizeMode="contain"
          style={[StyleSheet.absoluteFill, { padding: size * 0.15, opacity: showPicture ? 1 : 0 }]}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  letter: { fontWeight: '600' },
});
