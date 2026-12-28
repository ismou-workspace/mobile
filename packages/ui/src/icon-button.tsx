import { type StyleProp, StyleSheet, type ViewStyle } from 'react-native';
import { Press } from './pressable';
import { colors, shadows, TOUCH } from './tokens';
import type { Icon } from './types';

export type IconButtonVariant = 'plain' | 'mist' | 'ink' | 'white';

/** A button that is only its icon: 44 to see, 48 to touch, named for TalkBack. */
export function IconButton({
  icon: Drawing,
  label,
  onPress,
  onLongPress,
  variant = 'plain',
  filled = false,
  color,
  disabled = false,
  style,
}: {
  icon: Icon;
  label: string;
  onPress: () => void;
  onLongPress?: () => void;
  variant?: IconButtonVariant;
  /** The icon filled: a state is on. */
  filled?: boolean;
  color?: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Press
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={disabled}
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      hitSlop={(TOUCH - 44) / 2}
      style={[styles.button, styles[variant], disabled && styles.disabled, style]}
    >
      <Drawing
        size={24}
        weight={filled ? 'fill' : 'regular'}
        color={color ?? (variant === 'ink' ? colors.white : colors.ink)}
      />
    </Press>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plain: {},
  mist: { backgroundColor: colors.mist },
  ink: { backgroundColor: colors.ink },
  white: { backgroundColor: colors.white, boxShadow: shadows.rest },
  disabled: { opacity: 0.4 },
});
