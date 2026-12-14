import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';
import { Text } from './text';
import { useColors } from './theme';

export type ButtonTone = 'primary' | 'secondary' | 'destructive';

/**
 * A pill-shaped button across its container: the primary on the app's colour, the secondary
 * outlined, the destructive outlined in red. `busy` shows a spinner in place of the label.
 */
export function Button({
  label,
  onPress,
  tone = 'primary',
  disabled = false,
  busy = false,
}: {
  label: string;
  onPress: () => void;
  tone?: ButtonTone;
  disabled?: boolean;
  busy?: boolean;
}) {
  const colors = useColors();
  const filled = tone === 'primary';
  const ink = filled ? colors.accentText : tone === 'destructive' ? colors.danger : colors.text;
  const inactive = disabled || busy;
  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy }}
      android_ripple={{ color: colors.border }}
      style={[
        styles.button,
        filled
          ? { backgroundColor: colors.accent }
          : { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
        inactive && styles.inactive,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={ink} />
      ) : (
        <Text style={[styles.label, { color: ink }]}>{label}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { borderRadius: 999, paddingVertical: 14, alignItems: 'center', overflow: 'hidden' },
  inactive: { opacity: 0.5 },
  label: { fontSize: 16, fontWeight: '600' },
});
