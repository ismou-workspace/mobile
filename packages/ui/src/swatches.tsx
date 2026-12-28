import { useSharedMessages } from '@ismou-workspace/translations/react';
import { CheckIcon } from 'phosphor-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors, type TintName, TOUCH, tint } from './tokens';

export type Swatch = Exclude<TintName, 'pink'> | 'white';

/** Colours to pick from, each named for TalkBack. */
export function Swatches<V extends Swatch>({
  colours,
  value,
  onChange,
}: {
  colours: readonly V[];
  value: V | undefined;
  onChange: (value: V) => void;
}) {
  const t = useSharedMessages().ui.swatches;
  return (
    <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel={t.label}>
      {colours.map((colour) => {
        const white = colour === 'white';
        const selected = colour === value;
        return (
          <Pressable
            key={colour}
            onPress={() => onChange(colour)}
            accessibilityRole="radio"
            accessibilityLabel={t.names[colour]}
            accessibilityState={{ checked: selected }}
            style={styles.touch}
          >
            <View
              style={[
                styles.dot,
                { backgroundColor: white ? colors.white : tint(colour as TintName).base },
                white && styles.outline,
              ]}
            >
              {selected ? (
                <CheckIcon size={20} weight="bold" color={white ? colors.ink : colors.white} />
              ) : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap' },
  touch: { width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  outline: { borderWidth: 2, borderColor: colors.line },
});
