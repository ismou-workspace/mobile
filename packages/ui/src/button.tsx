import { ActivityIndicator, type StyleProp, StyleSheet, type ViewStyle } from 'react-native';
import { useTint } from './app-tint';
import { Press } from './pressable';
import { Text } from './text';
import { colors, TOUCH, tint } from './tokens';
import type { Icon } from './types';

/** `ink`: the one action of a surface. `tint`: the second. `mist`: the rest. `warn`: it warns. */
export type ButtonVariant = 'ink' | 'tint' | 'mist' | 'warn';

/** 44 high; 56 in a sheet or alone at the bottom; 32 in a row, still 48 to touch. */
export type ButtonSize = 'default' | 'tall' | 'small';

const HEIGHTS: Record<ButtonSize, number> = { default: 44, tall: 56, small: 32 };

export function Button({
  label,
  onPress,
  variant = 'ink',
  size = 'default',
  wide = false,
  icon: Drawing,
  busy = false,
  disabled = false,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  wide?: boolean;
  icon?: Icon;
  busy?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const app = useTint();
  const inactive = disabled || busy;
  const height = HEIGHTS[size];
  const look = {
    ink: { ground: colors.ink, text: colors.white },
    tint: { ground: app.soft, text: app.ink },
    mist: { ground: colors.mist, text: colors.ink },
    warn: { ground: tint('coral').soft, text: tint('coral').ink },
  }[variant];
  return (
    <Press
      onPress={onPress}
      disabled={inactive}
      accessibilityLabel={label}
      accessibilityState={{ disabled: inactive, busy }}
      hitSlop={Math.max(0, (TOUCH - height) / 2)}
      style={[
        styles.button,
        { minHeight: height, borderRadius: height / 2, backgroundColor: look.ground },
        wide && styles.wide,
        disabled && styles.disabled,
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={look.text} />
      ) : (
        <>
          {Drawing ? <Drawing size={20} weight="bold" color={look.text} /> : null}
          <Text style={[styles.label, { color: look.text }]}>{label}</Text>
        </>
      )}
    </Press>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 4,
  },
  wide: { alignSelf: 'stretch' },
  disabled: { opacity: 0.4 },
  label: { fontWeight: '500', textAlign: 'center' },
});
