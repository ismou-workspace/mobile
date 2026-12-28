import { type ComponentRef, type ReactNode, type Ref, useState } from 'react';
import {
  type TextInput as NativeTextInput,
  StyleSheet,
  type TextInputProps,
  View,
} from 'react-native';
import { Text, TextInput } from './text';
import { colors, radii, tint } from './tokens';

export type FieldProps = TextInputProps & {
  label: string;
  hint?: string;
  error?: string;
  /** Inside the field's box, after its text: an eye, a generator. */
  trailing?: ReactNode;
  ref?: Ref<ComponentRef<typeof NativeTextInput>>;
};

/** A labelled field, its hint below, its error in place of the hint. */
export function Field({
  label,
  hint,
  error,
  trailing,
  multiline = false,
  style,
  onFocus,
  onBlur,
  ...input
}: FieldProps) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Text variant="small">{label}</Text>
      <View style={[styles.box, focused && styles.focused, error ? styles.wrong : null]}>
        <TextInput
          accessibilityLabel={label}
          multiline={multiline}
          textAlignVertical={multiline ? 'top' : 'center'}
          {...input}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={[styles.input, multiline && styles.area, style]}
        />
        {trailing}
      </View>
      {error ? (
        <Text variant="small" accessibilityLiveRegion="polite" style={styles.error}>
          {error}
        </Text>
      ) : hint ? (
        <Text variant="small">{hint}</Text>
      ) : null}
    </View>
  );
}

/** A field of several lines, for notes. */
export function TextArea(props: FieldProps) {
  return <Field {...props} multiline />;
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    paddingRight: 4,
    borderRadius: radii.inner,
    borderWidth: 2,
    borderColor: colors.mist,
    backgroundColor: colors.mist,
  },
  focused: { borderColor: colors.ink, backgroundColor: colors.white },
  wrong: { borderColor: tint('coral').base },
  input: { flex: 1, paddingHorizontal: 14, paddingVertical: 10 },
  area: { minHeight: 140 },
  error: { color: tint('coral').ink },
});
