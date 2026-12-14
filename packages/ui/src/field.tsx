import type { ReactNode } from 'react';
import { StyleSheet, type TextInputProps, View } from 'react-native';
import { Text, TextInput } from './text';
import { useColors } from './theme';

export type FieldProps = TextInputProps & {
  label: string;
  hint?: string;
  error?: string;
  /** Drawn inside the field's box, after its text (an eye, a generate action). */
  trailing?: ReactNode;
};

/** A labelled text field, its hint below, its error in place of the hint. */
export function Field({ label, hint, error, multiline = false, trailing, ...input }: FieldProps) {
  const colors = useColors();
  const borderColor = error ? colors.danger : colors.border;
  const control = (
    <TextInput
      accessibilityLabel={label}
      multiline={multiline}
      textAlignVertical={multiline ? 'top' : 'center'}
      {...input}
      style={[
        styles.input,
        trailing ? styles.inlineInput : { borderColor },
        multiline && styles.textarea,
      ]}
    />
  );
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      {trailing ? (
        <View style={[styles.box, { borderColor }]}>
          {control}
          {trailing}
        </View>
      ) : (
        control
      )}
      {error ? (
        <Text style={[styles.error, { color: colors.danger }]}>{error}</Text>
      ) : hint ? (
        <Text style={[styles.hint, { color: colors.muted }]}>{hint}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  label: { fontSize: 13, fontWeight: '500' },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
  },
  // Inside a box with a trailing element: the box holds the border, the input only its text.
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingRight: 8,
  },
  inlineInput: { flex: 1, borderWidth: 0 },
  textarea: { minHeight: 120 },
  hint: { fontSize: 12 },
  error: { fontSize: 14 },
});
