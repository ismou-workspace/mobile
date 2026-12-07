import { type ReactNode, useState } from 'react';
import {
  Switch as NativeSwitch,
  Pressable,
  StyleSheet,
  TextInput,
  type TextInputProps,
  View,
} from 'react-native';
import { radius, space, useTheme } from '../theme/theme';
import { Text, textStyle } from './text';

export type FieldProps = {
  label: string;
  /** Under the label: what the field is for. */
  hint?: string;
  /** Under the field, in the danger tone: why its value won't do. */
  error?: string;
  children: ReactNode;
};

/** A field with its label above, its hint, and the error its value has. */
export function Field({ label, hint, error, children }: FieldProps) {
  return (
    <View style={styles.field}>
      <View style={styles.labels}>
        <Text variant="smallLabel">{label}</Text>
        {hint ? (
          <Text variant="small" tone="muted">
            {hint}
          </Text>
        ) : null}
      </View>
      {children}
      {error ? (
        <Text variant="small" tone="danger">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

export type TextAreaProps = Omit<TextInputProps, 'style' | 'multiline'> & {
  /** How tall it starts, in lines of text. */
  lines?: number;
};

/** Text of several lines (instructions, a note): a card that grows with what is written. */
export function TextArea({ lines = 4, onFocus, onBlur, ...props }: TextAreaProps) {
  const { primary, ink } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      multiline
      placeholderTextColor={ink.mutedForeground}
      cursorColor={primary.solid}
      selectionColor={primary.soft}
      selectionHandleColor={primary.solid}
      {...props}
      onFocus={(event) => {
        setFocused(true);
        onFocus?.(event);
      }}
      onBlur={(event) => {
        setFocused(false);
        onBlur?.(event);
      }}
      style={[
        textStyle('body'),
        styles.area,
        {
          minHeight: 24 * lines + 24,
          color: ink.foreground,
          backgroundColor: ink.card,
          borderColor: focused ? primary.solid : ink.input,
        },
      ]}
    />
  );
}

export type SwitchRowProps = {
  title: string;
  description?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
};

/** A setting turned on or off: its name, what it does, and its switch. */
export function SwitchRow({ title, description, value, onValueChange, disabled }: SwitchRowProps) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      onPress={() => onValueChange(!value)}
      style={styles.switchRow}
    >
      <View style={styles.switchText}>
        <Text variant="label">{title}</Text>
        {description ? (
          <Text variant="small" tone="muted">
            {description}
          </Text>
        ) : null}
      </View>
      <Switch value={value} onValueChange={onValueChange} disabled={disabled} />
    </Pressable>
  );
}

/** A switch alone, in the primary: on a row of a list (a skill turned on). */
export function Switch({
  value,
  onValueChange,
  disabled,
  accessibilityLabel,
}: {
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
  accessibilityLabel?: string;
}) {
  const { primary, ink } = useTheme();
  return (
    <NativeSwitch
      value={value}
      onValueChange={onValueChange}
      disabled={disabled}
      accessibilityLabel={accessibilityLabel}
      trackColor={{ false: ink.input, true: primary.solid }}
      thumbColor={ink.card}
    />
  );
}

const styles = StyleSheet.create({
  field: { gap: space.sm },
  labels: { gap: space.xs },
  area: {
    borderRadius: radius.lg,
    borderWidth: 1,
    paddingHorizontal: space.md,
    paddingVertical: 12,
    textAlignVertical: 'top',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.md,
    paddingVertical: 12,
    minHeight: 64,
  },
  switchText: { flex: 1, gap: 2 },
});
