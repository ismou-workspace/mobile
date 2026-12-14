import { Pressable, StyleSheet, View } from 'react-native';
import type { Icon } from './action-sheet';
import { Text } from './text';
import { useColors } from './theme';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: Icon;
}

/**
 * Two to four options, one of them chosen: the chosen one takes the primary, its icon filled; the
 * others sit on the control's box.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  const colors = useColors();
  return (
    <View style={[styles.control, { borderColor: colors.border, backgroundColor: colors.surface }]}>
      {options.map((option) => {
        const selected = option.value === value;
        const ink = selected ? colors.accentText : colors.text;
        const OptionIcon = option.icon;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            style={[styles.segment, selected && { backgroundColor: colors.accent }]}
          >
            {OptionIcon ? (
              <OptionIcon size={16} color={ink} weight={selected ? 'fill' : 'regular'} />
            ) : null}
            <Text style={[styles.label, { color: ink }]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  control: {
    flexDirection: 'row',
    gap: 4,
    padding: 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 999,
  },
  segment: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 999,
  },
  label: { fontSize: 14, fontWeight: '500' },
});
