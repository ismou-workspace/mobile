import { type ComponentRef, type ReactNode, type Ref, useState } from 'react';
import { StyleSheet, TextInput, type TextInputProps, View } from 'react-native';
import type { Icon } from '../icons';
import { radius, space, useTheme } from '../theme/theme';
import { textStyle } from './text';

export type InputProps = Omit<TextInputProps, 'style'> & {
  /** Before the text: what the field is for (a search, an address). */
  icon?: Icon;
  /** After the text: a clear button, a unit. */
  trailing?: ReactNode;
  ref?: Ref<ComponentRef<typeof TextInput>>;
};

/** A one-line field: a pill on the card, its line in the primary while it has focus. */
export function Input({
  icon: IconComponent,
  trailing,
  onFocus,
  onBlur,
  ref,
  ...props
}: InputProps) {
  const { primary, ink } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View
      style={[
        styles.field,
        IconComponent ? styles.withIcon : null,
        { backgroundColor: ink.card, borderColor: focused ? primary.solid : ink.input },
      ]}
    >
      {IconComponent ? <IconComponent size={20} color={ink.mutedForeground} /> : null}
      <TextInput
        ref={ref}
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
        style={[textStyle('body'), styles.input, { color: ink.foreground }]}
      />
      {trailing}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    height: 48,
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingLeft: 20,
    paddingRight: 8,
  },
  withIcon: { paddingLeft: 16 },
  input: { flex: 1, height: '100%', paddingVertical: 0, includeFontPadding: false },
});
