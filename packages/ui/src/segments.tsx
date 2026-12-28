import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from './text';
import { colors, shadows, TOUCH } from './tokens';
import type { Icon } from './types';

/** Two to four views of one thing, side by side. */
export function Segments<V extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: readonly { value: V; label: string; icon?: Icon }[];
  value: V;
  onChange: (value: V) => void;
  label: string;
}) {
  return (
    <View style={styles.track} accessibilityRole="tablist" accessibilityLabel={label}>
      {options.map(({ icon: Drawing, ...option }) => (
        <Pressable
          key={option.value}
          onPress={() => onChange(option.value)}
          accessibilityRole="tab"
          accessibilityState={{ selected: option.value === value }}
          style={[styles.segment, option.value === value && styles.current]}
        >
          {Drawing ? <Drawing size={16} weight="bold" color={colors.ink} /> : null}
          <Text style={styles.label}>{option.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', backgroundColor: colors.mist, borderRadius: 24, padding: 4 },
  segment: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: TOUCH - 8,
    borderRadius: 20,
    paddingHorizontal: 8,
  },
  current: { backgroundColor: colors.white, boxShadow: shadows.rest },
  label: { fontWeight: '500', textAlign: 'center' },
});
