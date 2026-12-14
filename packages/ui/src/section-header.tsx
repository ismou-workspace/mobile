import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from './text';
import { useColors } from './theme';

/** The label of a list's section, small and muted, with an action on its right (a `+`). */
export function SectionHeader({ label, action }: { label: string; action?: ReactNode }) {
  const colors = useColors();
  return (
    <View style={styles.row}>
      <Text accessibilityRole="header" style={[styles.label, { color: colors.muted }]}>
        {label}
      </Text>
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 28,
    paddingHorizontal: 12,
  },
  label: { fontSize: 13, fontWeight: '500' },
});
