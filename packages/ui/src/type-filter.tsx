import { Pressable, ScrollView, StyleSheet } from 'react-native';
import { Text } from './text';
import { colors, TOUCH } from './tokens';
import type { Icon } from './types';

/** Kinds as pills under a search, one lit, the row running past the edge. */
export function TypeFilter<V extends string>({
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
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.row}
      contentContainerStyle={styles.content}
      accessibilityRole="tablist"
      accessibilityLabel={label}
    >
      {options.map(({ icon: Drawing, ...option }) => {
        const lit = option.value === value;
        const ink = lit ? colors.white : colors.ink;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: lit }}
            hitSlop={{ top: 6, bottom: 6 }}
            style={[styles.pill, lit && styles.lit]}
          >
            {Drawing ? <Drawing size={16} weight="bold" color={ink} /> : null}
            <Text style={[styles.label, { color: ink }]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { flexGrow: 0 },
  content: { gap: 8, paddingHorizontal: 8, paddingVertical: 6 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: TOUCH - 12,
    paddingHorizontal: 16,
    borderRadius: 18,
    backgroundColor: colors.mist,
  },
  lit: { backgroundColor: colors.ink },
  label: { fontWeight: '500' },
});
