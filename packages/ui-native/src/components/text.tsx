import {
  Text as NativeText,
  type TextProps as NativeTextProps,
  StyleSheet,
  type TextStyle,
} from 'react-native';
import { type FontWeight, fonts } from '../theme/fonts';
import { type Theme, useTheme } from '../theme/theme';

/** The text styles: Tailwind's sizes, Geist's weights. */
const VARIANTS = {
  /** The one big line of a screen that stands alone (sign-in). */
  display: { size: 30, line: 36, weight: 'semibold', tracking: -0.6 },
  title: { size: 24, line: 32, weight: 'semibold', tracking: -0.4 },
  /** A screen's name in its top bar, a sheet's or a dialog's title. */
  heading: { size: 20, line: 28, weight: 'semibold', tracking: -0.2 },
  subheading: { size: 18, line: 28, weight: 'medium', tracking: -0.1 },
  body: { size: 16, line: 24, weight: 'regular', tracking: 0 },
  /** A row's name, a button, a menu item. */
  label: { size: 16, line: 24, weight: 'medium', tracking: 0 },
  small: { size: 14, line: 20, weight: 'regular', tracking: 0 },
  smallLabel: { size: 14, line: 20, weight: 'medium', tracking: 0 },
  caption: { size: 12, line: 16, weight: 'regular', tracking: 0 },
  captionLabel: { size: 12, line: 16, weight: 'medium', tracking: 0 },
} as const satisfies Record<
  string,
  { size: number; line: number; weight: FontWeight; tracking: number }
>;

export type TextVariant = keyof typeof VARIANTS;

export type TextTone =
  | 'default'
  | 'muted'
  | 'primary'
  | 'onPrimary'
  | 'danger'
  | 'success'
  | 'sidebar';

function colorOf(theme: Theme, tone: TextTone): string {
  switch (tone) {
    case 'muted':
      return theme.ink.mutedForeground;
    case 'primary':
      return theme.primary.foreground;
    case 'onPrimary':
      return theme.primary.onSolid;
    case 'danger':
      return theme.tone('danger').foreground;
    case 'success':
      return theme.tone('success').foreground;
    case 'sidebar':
      return theme.ink.sidebarForeground;
    default:
      return theme.ink.foreground;
  }
}

/** A variant's style, for a text input or anything drawing text itself. */
export function textStyle(variant: TextVariant): TextStyle {
  const { size, line, weight, tracking } = VARIANTS[variant];
  return {
    fontFamily: fonts[weight],
    fontSize: size,
    lineHeight: line,
    letterSpacing: tracking,
  };
}

export type TextProps = NativeTextProps & {
  variant?: TextVariant;
  tone?: TextTone;
  /** A colour of its own (a tone's foreground): when the tones don't say it. */
  color?: string;
  align?: TextStyle['textAlign'];
};

/** Any text of the apps: one of the variants, in one of the tones. */
export function Text({
  variant = 'body',
  tone = 'default',
  color,
  align,
  style,
  ...props
}: TextProps) {
  const theme = useTheme();
  return (
    <NativeText
      {...props}
      style={[
        styles.text,
        textStyle(variant),
        { color: color ?? colorOf(theme, tone) },
        align ? { textAlign: align } : null,
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  text: { includeFontPadding: false },
});
