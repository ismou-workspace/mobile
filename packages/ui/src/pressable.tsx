import { useState } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { duration, easing, useStill } from './motion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** Anything that acts: it gives under the finger (97 %), or only fades when nothing may move. */
export function Press({
  style,
  disabled,
  onPressIn,
  onPressOut,
  ...props
}: Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle> }) {
  const still = useStill();
  const pressed = useSharedValue(0);
  const [held, setHeld] = useState(false);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: 1 - 0.03 * pressed.value }] }));
  const move = (to: number) => {
    pressed.value = withTiming(still ? 0 : to, { duration: duration.quick, easing: easing.quick });
    setHeld(to === 1);
  };
  return (
    <AnimatedPressable
      accessibilityRole="button"
      {...props}
      disabled={disabled}
      onPressIn={(event) => {
        move(1);
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        move(0);
        onPressOut?.(event);
      }}
      style={[style, held && { opacity: 0.85 }, animated]}
    />
  );
}
