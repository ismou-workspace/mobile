import { useSharedMessages } from '@ismou-workspace/translations/react';
import { StyleSheet, View } from 'react-native';
import { Text } from './text';
import { colors, tint } from './tokens';

/** A password's score, 0 to 4, as `pass-contracts` gives it. */
export type Score = 0 | 1 | 2 | 3 | 4;

const COLOURS = ['coral', 'coral', 'peach', 'mint', 'mint'] as const;

export function Strength({ score, tooShort = false }: { score: Score; tooShort?: boolean }) {
  const t = useSharedMessages().ui.strength;
  const words = [t.easy, t.easy, t.fair, t.strong, t.veryStrong];
  const word = tooShort ? t.tooShort : words[score];
  const colour = tint(tooShort ? 'coral' : COLOURS[score]).base;
  return (
    <View style={styles.row} accessible accessibilityLabel={word} accessibilityLiveRegion="polite">
      <View style={styles.bars}>
        {[1, 2, 3, 4].map((step) => (
          <View
            key={step}
            style={[
              styles.bar,
              { backgroundColor: !tooShort && step <= Math.max(score, 1) ? colour : colors.track },
            ]}
          />
        ))}
      </View>
      <Text variant="small">{word}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  bars: { flex: 1, flexDirection: 'row', gap: 4 },
  bar: { flex: 1, height: 8, borderRadius: 4 },
});
