import { StyleSheet, type TextInputProps, View } from 'react-native';
import { Text, TextInput } from './text';
import { useColors } from './theme';

/** A labelled text field, its hint below, its error in place of the hint. */
export function Field({
  label,
  hint,
  error,
  multiline = false,
  ...input
}: TextInputProps & { label: string; hint?: string; error?: string }) {
  const colors = useColors();
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        multiline={multiline}
        textAlignVertical={multiline ? 'top' : 'center'}
        {...input}
        style={[
          styles.input,
          { borderColor: error ? colors.danger : colors.border },
          multiline && styles.textarea,
        ]}
      />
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
  textarea: { minHeight: 120 },
  hint: { fontSize: 12 },
  error: { fontSize: 14 },
});
