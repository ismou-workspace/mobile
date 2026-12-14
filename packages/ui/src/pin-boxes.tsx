import { type ComponentRef, useRef, useState } from 'react';
import { type TextInput as NativeTextInput, Pressable, StyleSheet, View } from 'react-native';
import { complete, nextValue } from './pin-boxes-logic';
import { Text, TextInput } from './text';
import { useColors } from './theme';

/**
 * A PIN as a row of single-digit boxes, typed on the numeric keypad of a hidden field: a tap on the
 * boxes opens the keypad. `onComplete` runs once when the last digit is typed.
 */
export function PinBoxes({
  value,
  onChange,
  onComplete,
  label,
  length = 6,
  disabled = false,
  error,
}: {
  /** The digits typed so far. */
  value: string;
  onChange: (value: string) => void;
  onComplete?: (value: string) => void;
  /** The accessibility label of the row of boxes. */
  label: string;
  length?: number;
  disabled?: boolean;
  error?: string;
}) {
  const colors = useColors();
  const field = useRef<ComponentRef<typeof NativeTextInput>>(null);
  const [focused, setFocused] = useState(false);
  // The box that takes the next digit: the last one while the PIN is complete.
  const cursor = Math.min(value.length, length - 1);

  function handleText(text: string) {
    const digits = text.replace(/\D/g, '');
    // Typed: the new digits are appended. Deleted: the field holds what is left.
    const next =
      digits.length > value.length
        ? Array.from(digits.slice(value.length)).reduce(
            (current, digit) => nextValue(current, digit, length),
            value,
          )
        : digits.slice(0, length);
    if (next === value) return;
    onChange(next);
    if (complete(next, length)) onComplete?.(next);
  }

  const borderFor = (index: number) => {
    if (error) return colors.danger;
    return focused && !disabled && index === cursor ? colors.accent : colors.border;
  };

  return (
    <View style={styles.column}>
      <Pressable
        onPress={() => field.current?.focus()}
        disabled={disabled}
        accessibilityLabel={label}
        accessibilityState={{ disabled }}
        style={styles.row}
      >
        {Array.from({ length }, (_, index) => (
          <View
            // biome-ignore lint/suspicious/noArrayIndexKey: the boxes are positions, never reordered
            key={index}
            style={[
              styles.box,
              { backgroundColor: colors.surface, borderColor: borderFor(index) },
              disabled && styles.disabled,
            ]}
          >
            <Text style={styles.digit}>{value.charAt(index)}</Text>
          </View>
        ))}
        <TextInput
          ref={field}
          value={value}
          onChangeText={handleText}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          keyboardType="number-pad"
          maxLength={length}
          editable={!disabled}
          caretHidden
          style={styles.hidden}
        />
      </Pressable>
      {error ? <Text style={[styles.error, { color: colors.danger }]}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  column: { gap: 8 },
  row: { flexDirection: 'row', gap: 8 },
  box: {
    flex: 1,
    maxWidth: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 12,
  },
  disabled: { opacity: 0.5 },
  digit: { fontSize: 24, fontWeight: '600' },
  // Kept in the tree for the keypad, invisible: the boxes show the digits.
  hidden: { position: 'absolute', width: 1, height: 1, opacity: 0 },
  error: { fontSize: 14 },
});
