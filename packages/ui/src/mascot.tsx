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
import Svg, { Circle, Path } from 'react-native-svg';
import { useColors } from './theme';

/*
 * A mascot: a body (an SVG path in the 0..100 box, the form of an agent) and two eyes cut out of it,
 * at the platform's place for them (x 50 ± 8.5, y 40). The web draws the same shapes with the
 * platform's open-bot-avatar; the phone draws them flat.
 */

/** The eyes' centres, in the 0..100 box, and their radius. */
const EYES = [
  { cx: 41.5, cy: 40 },
  { cx: 58.5, cy: 40 },
] as const;
const EYE_RADIUS = 5;
/** How far the body bobs while thinking, in the 0..100 box. */
const BOB = 3;

export interface MascotProps {
  /** Width and height, in pixels. */
  size: number;
  /** The body's outline, a path in the 0..100 box. */
  body: string;
  /** The body's colour: the primary by default. */
  color?: string;
  /** The eyes' colour: the background by default, so they read as cut-outs. */
  eyeColor?: string;
  /** While its answer is written: the body bobs. */
  thinking?: boolean;
  /** Its name, for the people who can't see it. Empty marks it decorative. */
  label?: string;
}

/** A mascot, drawn flat: its body in a colour, its eyes cut out. */
export function Mascot({ size, body, color, eyeColor, thinking = false, label }: MascotProps) {
  const colors = useColors();
  const bob = useSharedValue(0);

  useEffect(() => {
    if (thinking) {
      bob.value = withRepeat(
        withSequence(
          withTiming(-BOB, { duration: 420, easing: Easing.inOut(Easing.quad) }),
          withTiming(0, { duration: 420, easing: Easing.inOut(Easing.quad) }),
        ),
        -1,
        false,
      );
    } else {
      cancelAnimation(bob);
      bob.value = withTiming(0, { duration: 160 });
    }
  }, [thinking, bob]);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: (bob.value * size) / 100 }],
  }));

  return (
    <Animated.View
      style={[{ width: size, height: size }, style]}
      accessible={label !== undefined && label !== ''}
      accessibilityRole="image"
      accessibilityLabel={label || undefined}
    >
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Path d={body} fill={color ?? colors.accent} />
        {EYES.map((eye) => (
          <Circle
            key={`${eye.cx}`}
            cx={eye.cx}
            cy={eye.cy}
            r={EYE_RADIUS}
            fill={eyeColor ?? colors.background}
          />
        ))}
      </Svg>
    </Animated.View>
  );
}
