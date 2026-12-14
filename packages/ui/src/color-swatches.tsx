import { Pressable, StyleSheet, View } from 'react-native';
import { useColors } from './theme';

/** A row of round swatches to choose a colour from: a project's. */
export function ColorSwatches<Name extends string>({
  swatches,
  value,
  onChange,
  labelOf,
  disabled = false,
}: {
  /** Each colour's name and value. */
  swatches: Readonly<Record<Name, string>>;
  value: Name | null;
  onChange: (color: Name) => void;
  labelOf: (color: Name) => string;
  disabled?: boolean;
}) {
  const colors = useColors();
  return (
    <View style={styles.swatches} accessibilityRole="radiogroup">
      {(Object.keys(swatches) as Name[]).map((name) => {
        const selected = value === name;
        return (
          <Pressable
            key={name}
            accessibilityRole="radio"
            accessibilityLabel={labelOf(name)}
            accessibilityState={{ selected, disabled }}
            disabled={disabled}
            onPress={() => onChange(name)}
            style={[
              styles.swatch,
              { backgroundColor: swatches[name] },
              selected && { borderWidth: 3, borderColor: colors.text },
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  swatch: { width: 40, height: 40, borderRadius: 20 },
});
