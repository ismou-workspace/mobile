import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { Text } from './text';
import { useColors } from './theme';

/** One pulse of the status line, from full to faded and back. */
const PULSE_MS = 1600;

/**
 * A muted line under a title: what the assistant is doing now. While `pulsing`, it breathes (its
 * opacity pulses; the web sweeps a shimmer over it), and stands still when the system asks for
 * reduced motion. Live for screen readers: each change of it is announced.
 */
export function StatusLine({ children, pulsing = false }: { children: string; pulsing?: boolean }) {
  const colors = useColors();
  const reduceMotion = useReducedMotion();
  const pulse = useSharedValue(1);
  useEffect(() => {
    if (!pulsing || reduceMotion) {
      pulse.value = 1;
      return;
    }
    pulse.value = withRepeat(
      withTiming(0.45, { duration: PULSE_MS / 2, easing: Easing.inOut(Easing.ease) }),
      -1,
      true,
    );
  }, [pulse, pulsing, reduceMotion]);
  const style = useAnimatedStyle(() => ({ opacity: pulse.value }));

  return (
    <Animated.View style={style}>
      <Text
        numberOfLines={1}
        accessibilityLiveRegion="polite"
        style={[styles.line, { color: colors.muted }]}
      >
        {children}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  line: { fontSize: 13, lineHeight: 17 },
});
