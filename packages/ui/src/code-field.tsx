import { useSharedMessages } from '@ismou-workspace/translations/react';
import { type ComponentRef, useRef, useState } from 'react';
import { type TextInput as NativeTextInput, Pressable, StyleSheet, View } from 'react-native';
import { complete, nextValue } from './code-field-logic';
import { Text, TextInput } from './text';
import { colors, radii, tint } from './tokens';

/**
 * A code as one box per digit, typed on the number pad of a hidden field. `onComplete` runs when
 * the last digit is typed.
 */
export function CodeField({
  value,
  onChange,
  onComplete,
  label,
  length = 6,
  disabled = false,
  error,
}: {
  value: string;
  onChange: (value: string) => void;
  onComplete?: (value: string) => void;
  label: string;
  length?: number;
  disabled?: boolean;
  error?: string;
}) {
  const t = useSharedMessages().ui.codeField;
  const field = useRef<ComponentRef<typeof NativeTextInput>>(null);
  const [focused, setFocused] = useState(false);
  const cursor = Math.min(value.length, length - 1);

  function type(text: string) {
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

  return (
    <View style={styles.column}>
      <Pressable
        onPress={() => field.current?.focus()}
        disabled={disabled}
        accessibilityLabel={`${label}, ${t.digit(cursor + 1, length)}`}
        accessibilityState={{ disabled }}
        style={[styles.row, disabled && styles.disabled]}
      >
        {Array.from({ length }, (_, index) => (
          <View
            // biome-ignore lint/suspicious/noArrayIndexKey: the boxes are places, never reordered
            key={index}
            style={[
              styles.box,
              focused && index === cursor && styles.cursor,
              error ? styles.wrong : null,
            ]}
          >
            <Text variant="subtitle" style={styles.digit}>
              {value.charAt(index)}
            </Text>
          </View>
        ))}
        <TextInput
          ref={field}
          value={value}
          onChangeText={type}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          keyboardType="number-pad"
          maxLength={length}
          editable={!disabled}
          caretHidden
          style={styles.hidden}
        />
      </Pressable>
      {error ? (
        <Text variant="small" accessibilityLiveRegion="polite" style={styles.error}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  column: { gap: 8, alignItems: 'center' },
  row: { flexDirection: 'row', gap: 8 },
  box: {
    width: 44,
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.mist,
    borderRadius: radii.image,
    backgroundColor: colors.mist,
  },
  cursor: { borderColor: colors.ink },
  wrong: { borderColor: tint('coral').base },
  disabled: { opacity: 0.5 },
  digit: { fontVariant: ['tabular-nums'] },
  hidden: { position: 'absolute', width: 1, height: 1, opacity: 0 },
  error: { color: tint('coral').ink },
});
