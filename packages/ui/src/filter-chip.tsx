import { Pressable, StyleSheet } from 'react-native';
import type { Icon } from './action-sheet';
import { Text } from './text';
import { useColors } from './theme';

/**
 * A chip narrowing a list to one kind (a search's conversations or messages): its icon, its
 * label, how many it holds. Selected, it takes the primary.
 */
export function FilterChip({
  label,
  icon: ChipIcon,
  count,
  selected,
  onPress,
}: {
  label: string;
  icon?: Icon;
  count?: number;
  selected: boolean;
  onPress: () => void;
}) {
  const colors = useColors();
  const ink = selected ? colors.accentText : colors.text;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[
        styles.chip,
        selected
          ? { backgroundColor: colors.accent, borderColor: colors.accent }
          : { backgroundColor: colors.background, borderColor: colors.border },
      ]}
    >
      {ChipIcon ? <ChipIcon size={16} color={ink} weight={selected ? 'fill' : 'regular'} /> : null}
      <Text style={[styles.label, { color: ink }]}>{label}</Text>
      {count !== undefined ? (
        <Text style={[styles.label, { color: selected ? colors.accentText : colors.muted }]}>
          {count}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  label: { fontSize: 14, fontWeight: '500' },
});
