import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import type { Icon } from '../icons';
import { radius, space, useTheme } from '../theme/theme';
import { Text } from './text';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';

export type ButtonProps = {
  label: string;
  onPress: () => void;
  /**
   * `primary`: the app's colour, the one coloured control of a screen. `secondary`: a muted
   * ground. `outline`: a card with a line. `ghost`: nothing until pressed. `danger`: removes.
   */
  variant?: ButtonVariant;
  size?: 'default' | 'sm';
  /** Before the label. */
  icon?: Icon;
  /** An action in progress: a spinner in place of the icon, the button disabled meanwhile. */
  loading?: boolean;
  disabled?: boolean;
  /** Takes the width of its container. */
  block?: boolean;
  accessibilityLabel?: string;
};

/** A button: a pill, its label medium, an icon before it if any. */
export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'default',
  icon: IconComponent,
  loading = false,
  disabled = false,
  block = false,
  accessibilityLabel,
}: ButtonProps) {
  const { primary, ink, tone } = useTheme();
  const danger = tone('danger');
  const look = {
    primary: { ground: primary.solid, pressed: primary.dark, ink: primary.onSolid, line: null },
    secondary: {
      ground: ink.secondary,
      pressed: ink.input,
      ink: ink.secondaryForeground,
      line: null,
    },
    outline: { ground: ink.card, pressed: ink.muted, ink: ink.foreground, line: ink.border },
    ghost: { ground: 'transparent', pressed: ink.accent, ink: ink.foreground, line: null },
    danger: { ground: danger.solid, pressed: danger.dark, ink: danger.onSolid, line: null },
  }[variant];
  const small = size === 'sm';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        small ? styles.small : styles.default,
        block && styles.block,
        {
          backgroundColor: pressed ? look.pressed : look.ground,
          borderColor: look.line ?? 'transparent',
          opacity: disabled ? 0.5 : 1,
        },
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={look.ink} />
      ) : IconComponent ? (
        <IconComponent size={small ? 18 : 20} color={look.ink} />
      ) : null}
      <Text variant={small ? 'smallLabel' : 'label'} color={look.ink} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

export type IconButtonProps = {
  icon: Icon;
  /** What it does: read aloud, its only name. */
  label: string;
  onPress: () => void;
  /** Switched on: its icon filled, in the primary, on a veil. */
  active?: boolean;
  size?: 'default' | 'sm';
  tone?: 'default' | 'muted';
  disabled?: boolean;
};

/** A round button holding one icon: top bars, rows, fields. */
export function IconButton({
  icon: IconComponent,
  label,
  onPress,
  active = false,
  size = 'default',
  tone = 'default',
  disabled = false,
}: IconButtonProps) {
  const { primary, ink } = useTheme();
  const small = size === 'sm';
  const color = active ? primary.solid : tone === 'muted' ? ink.mutedForeground : ink.foreground;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active, disabled }}
      disabled={disabled}
      hitSlop={small ? 8 : 4}
      onPress={onPress}
      style={({ pressed }) => [
        small ? styles.iconSmall : styles.icon,
        {
          backgroundColor: pressed || active ? ink.accent : 'transparent',
          opacity: disabled ? 0.5 : 1,
        },
      ]}
    >
      <IconComponent size={small ? 20 : 24} color={color} weight={active ? 'fill' : 'regular'} />
    </Pressable>
  );
}

/** Controls side by side, at the end of their row (a dialog's buttons). */
export function ButtonRow({ children }: { children: ReactNode }) {
  return <View style={styles.row}>{children}</View>;
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  default: { height: 48, paddingHorizontal: 24 },
  small: { height: 40, paddingHorizontal: 16 },
  block: { alignSelf: 'stretch' },
  icon: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconSmall: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: { flexDirection: 'row', justifyContent: 'flex-end', gap: space.sm },
});
