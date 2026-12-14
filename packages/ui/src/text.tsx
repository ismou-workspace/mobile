import type { ComponentRef, Ref } from 'react';
import {
  Text as NativeText,
  TextInput as NativeTextInput,
  StyleSheet,
  type TextInputProps,
  type TextProps,
  type TextStyle,
} from 'react-native';
import { geistFamily } from './fonts';
import { useColors } from './theme';

/** A style in Geist: its weight as the family Android needs, not as `fontWeight`. */
function inGeist(style: TextProps['style']): TextStyle {
  const flat = StyleSheet.flatten(style) ?? {};
  // A monospace text (code) keeps its own family.
  if (flat.fontFamily) return flat;
  const { fontWeight, ...rest } = flat;
  return { ...rest, fontFamily: geistFamily(fontWeight) };
}

/** Text, in Geist, in the text colour unless the style says otherwise. */
export function Text({ style, ...props }: TextProps) {
  const colors = useColors();
  return <NativeText {...props} style={inGeist([{ color: colors.text }, style])} />;
}

/** A text field, in Geist; `ref` reaches the native field (to focus it). */
export function TextInput({
  style,
  ...props
}: TextInputProps & { ref?: Ref<ComponentRef<typeof NativeTextInput>> }) {
  const colors = useColors();
  return (
    <NativeTextInput
      placeholderTextColor={colors.muted}
      selectionColor={colors.accent}
      {...props}
      style={inGeist([{ color: colors.text }, style])}
    />
  );
}
