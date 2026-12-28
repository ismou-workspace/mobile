import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from './text';
import { colors, TOUCH } from './tokens';

/** One choice of a few, all shown. */
export function Radio<V extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: readonly { value: V; label: string; detail?: string }[];
  value: V;
  onChange: (value: V) => void;
  label: string;
}) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((option) => (
        <Pressable
          key={option.value}
          onPress={() => onChange(option.value)}
          accessibilityRole="radio"
          accessibilityState={{ checked: option.value === value }}
          style={styles.row}
        >
          <View style={[styles.circle, option.value === value && styles.on]} />
          <View style={styles.texts}>
            <Text>{option.label}</Text>
            {option.detail ? <Text variant="small">{option.detail}</Text> : null}
          </View>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: TOUCH },
  circle: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: colors.edge },
  on: { borderWidth: 7, borderColor: colors.ink },
  texts: { flex: 1 },
});
