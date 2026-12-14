import { StyleSheet, View } from 'react-native';
import { letterOf, markColorIndex } from './letter-mark-logic';
import { Text } from './text';
import { PROJECT_COLOR_HEX, useColors } from './theme';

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
 * title, so an item keeps its colour. Decorative: the title is written next to it.
 */
export function LetterMark({
  title,
  size = 40,
  shape = 'round',
}: {
  title: string;
  size?: number;
  shape?: 'round' | 'square';
}) {
  const colors = useColors();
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
          backgroundColor: background,
        },
      ]}
    >
      <Text style={[styles.letter, { color: colors.accentText, fontSize: size * 0.45 }]}>
        {letterOf(title)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  letter: { fontWeight: '600' },
});
