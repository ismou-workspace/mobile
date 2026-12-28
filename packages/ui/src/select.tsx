import { CaretDownIcon } from 'phosphor-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Menu } from './menu';
import { Text } from './text';
import { colors, radii } from './tokens';
import type { Icon } from './types';

export interface Choice<V> {
  value: V;
  label: string;
  icon?: Icon;
}

/** One choice among several: it opens a sheet, the current one ticked. */
export function Select<V extends string | number>({
  label,
  value,
  options,
  onChange,
  empty,
  disabled = false,
}: {
  label: string;
  value: V | undefined;
  options: readonly Choice<V>[];
  onChange: (value: V) => void;
  empty?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const chosen = options.find((option) => option.value === value)?.label ?? empty ?? '';
  return (
    <View style={styles.box}>
      <Text variant="small">{label}</Text>
      <Pressable
        onPress={() => setOpen(true)}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${chosen}`}
        accessibilityState={{ disabled, expanded: open }}
        style={[styles.field, disabled && styles.disabled]}
      >
        <Text style={styles.value}>{chosen}</Text>
        <CaretDownIcon size={16} weight="bold" color={colors.ink} />
      </Pressable>
      <Menu
        visible={open}
        onClose={() => setOpen(false)}
        title={label}
        items={options.map((option) => ({
          label: option.label,
          icon: option.icon,
          checked: option.value === value,
          onPress: () => onChange(option.value),
        }))}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 6 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 52,
    paddingHorizontal: 16,
    borderRadius: radii.inner,
    backgroundColor: colors.mist,
  },
  disabled: { opacity: 0.5 },
  value: { flex: 1 },
});
