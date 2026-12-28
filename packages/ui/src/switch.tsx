import { useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { duration, easing, useStill } from './motion';
import { colors, TOUCH } from './tokens';

export function Switch({
  value,
  onChange,
  label,
  disabled = false,
}: {
  value: boolean;
  onChange: (value: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  const still = useStill();
  const on = useSharedValue(value ? 1 : 0);
  useEffect(() => {
    on.value = still
      ? Number(value)
      : withTiming(Number(value), { duration: duration.quick, easing: easing.quick });
  }, [value, still, on]);
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: on.value * 20 }] }));
  return (
    <Pressable
      onPress={() => onChange(!value)}
      disabled={disabled}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled }}
      hitSlop={(TOUCH - 28) / 2}
      style={[
        styles.track,
        { backgroundColor: value ? colors.ink : colors.edge },
        disabled && styles.disabled,
      ]}
    >
      <Animated.View style={[styles.knob, knob]} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: { width: 48, height: 28, borderRadius: 14, padding: 4 },
  knob: { width: 20, height: 20, borderRadius: 10, backgroundColor: colors.white },
  disabled: { opacity: 0.4 },
});
