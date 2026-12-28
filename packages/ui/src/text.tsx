import type { ComponentRef, Ref } from 'react';
import {
  Text as NativeText,
  TextInput as NativeTextInput,
  StyleSheet,
  type TextInputProps,
  type TextProps,
  type TextStyle,
} from 'react-native';
import { colors } from './tokens';
import { fontFamily, MAX_FONT_SCALE, type TextVariant, variantStyle } from './type-scale';

/** A style in Host Grotesk: its weight as the family Android needs, not as `fontWeight`. */
function inFamily(style: TextProps['style']): TextStyle {
  const flat = StyleSheet.flatten(style) ?? {};
  // A monospace text (code) keeps its own family.
  if (flat.fontFamily) return flat;
  const { fontWeight, ...rest } = flat;
  return { ...rest, fontFamily: fontFamily(fontWeight) };
}

/** Text in the design system's styles; `style` may change any of them. */
export function Text({
  variant = 'body',
  style,
  ...props
}: TextProps & { variant?: TextVariant; ref?: Ref<ComponentRef<typeof NativeText>> }) {
  return (
    <NativeText
      maxFontSizeMultiplier={MAX_FONT_SCALE}
      {...props}
      style={inFamily([variantStyle(variant), style])}
    />
  );
}

/** A bare text field in Host Grotesk; `ref` reaches the native field (to focus it). */
export function TextInput({
  style,
  ...props
}: TextInputProps & { ref?: Ref<ComponentRef<typeof NativeTextInput>> }) {
  return (
    <NativeTextInput
      maxFontSizeMultiplier={MAX_FONT_SCALE}
      placeholderTextColor={colors.placeholder}
      selectionColor={colors.ink}
      {...props}
      style={inFamily([{ fontSize: 16, color: colors.ink }, style])}
    />
  );
}
