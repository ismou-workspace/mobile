import { EyeIcon, EyeSlashIcon } from 'phosphor-react-native';
import { type ReactNode, useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Field, type FieldProps } from './field';
import { useColors } from './theme';

/**
 * A field for a secret: hidden as it is typed, revealed by its eye (filled while revealed).
 * `generate` is the slot of an action that fills the field, drawn beside the eye.
 */
export function SecureField({
  generate,
  showLabel,
  hideLabel,
  ...field
}: Omit<FieldProps, 'trailing' | 'secureTextEntry'> & {
  generate?: ReactNode;
  /** Accessibility labels of the eye, which reveals or hides the text. */
  showLabel: string;
  hideLabel: string;
}) {
  const colors = useColors();
  const [revealed, setRevealed] = useState(false);
  const ToggleIcon = revealed ? EyeSlashIcon : EyeIcon;
  return (
    <Field
      autoCorrect={false}
      {...field}
      secureTextEntry={!revealed}
      trailing={
        <>
          {generate}
          <Pressable
            onPress={() => setRevealed((shown) => !shown)}
            accessibilityRole="button"
            accessibilityLabel={revealed ? hideLabel : showLabel}
            hitSlop={12}
            style={styles.toggle}
          >
            <ToggleIcon size={20} color={colors.muted} weight={revealed ? 'fill' : 'regular'} />
          </Pressable>
        </>
      }
    />
  );
}

const styles = StyleSheet.create({
  toggle: { padding: 4 },
});
