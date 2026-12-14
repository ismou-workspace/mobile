import { useColors } from '@ismou-workspace/mobile-ui';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

/*
 * The frame shown while a picture is drawn: an 8 × 8 grid of dots pulsing in a diagonal wave
 * (each 90 ms after its neighbour), as the web's.
 */

const GRID = 8;
const DOTS = Array.from({ length: GRID * GRID }, (_, index) => index);
/** One pulse. */
const PULSE_MS = 2000;
/** Between two neighbouring dots. */
const WAVE_STEP_MS = 90;
const SIZE = 208;

/** A picture being drawn; `label` says what for screen readers. */
export function ImageGeneration({ label }: { label: string }) {
  const colors = useColors();
  const reduceMotion = useReducedMotion();
  // One clock for every dot: each reads it with its own delay.
  const clock = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return;
    clock.value = withRepeat(
      withTiming(1, { duration: PULSE_MS, easing: Easing.linear }),
      -1,
      false,
    );
  }, [clock, reduceMotion]);

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      style={[styles.frame, { backgroundColor: colors.background, borderColor: colors.border }]}
    >
      <View style={styles.grid}>
        {DOTS.map((dot) => (
          <Dot
            key={dot}
            clock={clock}
            delayMs={(Math.floor(dot / GRID) + (dot % GRID)) * WAVE_STEP_MS}
            color={`${colors.text}33`}
          />
        ))}
      </View>
    </View>
  );
}

/** A dot: full, down to three quarters mid-pulse, back, shifted by its place in the wave. */
function Dot({
  clock,
  delayMs,
  color,
}: {
  clock: SharedValue<number>;
  delayMs: number;
  color: string;
}) {
  const phase = delayMs / PULSE_MS;
  const style = useAnimatedStyle(() => {
    const time = (clock.value - phase + 1) % 1;
    return { opacity: 0.75 + 0.25 * Math.cos(2 * Math.PI * time) };
  });
  return (
    <View style={styles.cell}>
      <Animated.View style={[styles.dot, { backgroundColor: color }, style]} />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    width: SIZE,
    height: SIZE,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    padding: 24,
  },
  grid: { flex: 1, flexDirection: 'row', flexWrap: 'wrap' },
  cell: {
    width: `${100 / GRID}%`,
    height: `${100 / GRID}%`,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: { width: 4, height: 4, borderRadius: 2 },
});
