import { CopyIcon } from 'phosphor-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { maskValue } from './copy-row-logic';
import { Text } from './text';
import { useColors } from './theme';

/**
 * A row of a list showing a label and its value (masked when it is a secret), and a copy button on
 * its right. The app copies: `onCopy` gets the value; the component never touches the clipboard.
 */
export function CopyRow({
  label,
  value,
  masked = false,
  copyLabel,
  onCopy,
}: {
  label: string;
  value: string;
  masked?: boolean;
  /** The copy button's accessibility label. */
  copyLabel: string;
  onCopy: (value: string) => void;
}) {
  const colors = useColors();
  return (
    <View style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.texts}>
        <Text style={[styles.label, { color: colors.muted }]} numberOfLines={1}>
          {label}
        </Text>
        <Text style={styles.value} numberOfLines={1}>
          {masked ? maskValue(value) : value}
        </Text>
      </View>
      <Pressable
        onPress={() => onCopy(value)}
        accessibilityRole="button"
        accessibilityLabel={copyLabel}
        android_ripple={{ color: colors.border, borderless: true }}
        hitSlop={12}
        style={styles.copy}
      >
        <CopyIcon size={20} color={colors.accent} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    paddingLeft: 16,
    paddingRight: 8,
    paddingVertical: 12,
    overflow: 'hidden',
  },
  texts: { flex: 1, gap: 2 },
  label: { fontSize: 13, fontWeight: '500' },
  value: { fontSize: 16 },
  copy: { padding: 8, borderRadius: 999, overflow: 'hidden' },
});
