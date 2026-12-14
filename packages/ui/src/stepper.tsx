import { MinusIcon, PlusIcon } from 'phosphor-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import type { Icon } from './action-sheet';
import { step } from './stepper-logic';
import { Text } from './text';
import { useColors } from './theme';

/**
 * A whole number in [min, max] moved by a minus and a plus button, the label on the left. A button
 * is disabled where the number cannot move any further.
 */
export function Stepper({
  value,
  min,
  max,
  onChange,
  label,
  decreaseLabel,
  increaseLabel,
}: {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  label: string;
  /** The accessibility labels of the minus and the plus buttons. */
  decreaseLabel: string;
  increaseLabel: string;
}) {
  const colors = useColors();
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.controls}>
        <StepButton
          icon={MinusIcon}
          accessibilityLabel={decreaseLabel}
          disabled={value <= min}
          onPress={() => onChange(step(value, -1, min, max))}
        />
        <Text style={[styles.value, { color: colors.text }]}>{value}</Text>
        <StepButton
          icon={PlusIcon}
          accessibilityLabel={increaseLabel}
          disabled={value >= max}
          onPress={() => onChange(step(value, 1, min, max))}
        />
      </View>
    </View>
  );
}

function StepButton({
  icon: StepIcon,
  accessibilityLabel,
  disabled,
  onPress,
}: {
  icon: Icon;
  accessibilityLabel: string;
  disabled: boolean;
  onPress: () => void;
}) {
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      android_ripple={{ color: colors.border, borderless: true }}
      style={[styles.button, { borderColor: colors.border }, disabled && styles.disabled]}
    >
      <StepIcon size={18} color={colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  label: { flex: 1, fontSize: 16 },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  button: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 999,
    overflow: 'hidden',
  },
  disabled: { opacity: 0.4 },
  value: {
    minWidth: 40,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
});
