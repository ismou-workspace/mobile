import { useEffect } from 'react';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path, Rect } from 'react-native-svg';
import { MASCOT } from '../theme/design-tokens';
import { useTheme } from '../theme/theme';

/** An eye at scale 1, on the 100px grid: a capsule, as open-bot-avatar draws it. */
const EYE = { width: 5.8, height: 16.7 };

/** One full turn about every 1.1 seconds, one bounce every 0.9 seconds, as on the web. */
const TURN_MS = 1100;
const BOUNCE_MS = 900;
const BOUNCE_PX = 5;

export type MascotProps = {
  size: number;
  /** Its body: the primary by default; white on painted surfaces. */
  color?: string;
  /** Its eyes: the page's canvas by default, so they read as cut-outs. */
  eyeColor?: string;
  /** While true it spins and bounces (an answer being written). */
  thinking?: boolean;
};

/** The Ismou mascot, the face of an assistant: still at rest, spinning while it thinks. */
export function Mascot({ size, color, eyeColor, thinking = false }: MascotProps) {
  const { primary } = useTheme();
  const turn = useSharedValue(0);
  const lift = useSharedValue(0);

  useEffect(() => {
    if (thinking) {
      turn.value = withRepeat(
        withTiming(turn.value + 360, { duration: TURN_MS, easing: Easing.linear }),
        -1,
      );
      lift.value = withRepeat(
        withSequence(
          withTiming(-BOUNCE_PX, { duration: BOUNCE_MS / 2, easing: Easing.out(Easing.quad) }),
          withTiming(0, { duration: BOUNCE_MS / 2, easing: Easing.in(Easing.quad) }),
        ),
        -1,
      );
      return;
    }
    // It settles upright, never jumping back.
    cancelAnimation(turn);
    cancelAnimation(lift);
    turn.value = withTiming(Math.ceil(turn.value / 360) * 360, { duration: 400 });
    lift.value = withTiming(0, { duration: 200 });
  }, [thinking, turn, lift]);

  const motion = useAnimatedStyle(() => ({
    transform: [{ translateY: lift.value }, { rotate: `${turn.value % 360}deg` }],
  }));

  const { x, y, spacing, scale } = MASCOT.eyes;
  const eyeWidth = EYE.width * scale;
  const eyeHeight = EYE.height * scale;
  const eyes = [x - spacing / 2, x + spacing / 2];

  return (
    <Animated.View style={[{ width: size, height: size }, motion]}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Path d={MASCOT.body} fill={color ?? primary.solid} />
        {eyes.map((centre) => (
          <Rect
            key={centre}
            x={centre - eyeWidth / 2}
            y={y - eyeHeight / 2}
            width={eyeWidth}
            height={eyeHeight}
            rx={eyeWidth / 2}
            fill={eyeColor ?? primary.canvas}
          />
        ))}
      </Svg>
    </Animated.View>
  );
}
