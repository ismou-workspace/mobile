import { FurMascot } from '@ismou-workspace/mascot';
import { Component, type ReactNode, useEffect, useRef } from 'react';
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { useColors } from './theme';

/*
 * A mascot: a fluffy body (an SVG path in the 0..100 box, the form of an agent), two eyes whose
 * pupils glance about and that blink, and a body that breathes at rest and hops, squashing on each
 * landing, while its answer is written. The web draws the same shapes with the platform's
 * open-bot-avatar; the phone draws them flat, moved by reanimated.
 */

/** The eyes' centres, in the 0..100 box. */
const EYES = [
  { cx: 41, cy: 41 },
  { cx: 59, cy: 41 },
] as const;
const EYE_RADIUS = 6.2;
const PUPIL_RADIUS = 3.3;
/** How far a pupil travels from the eye's centre, in the 0..100 box. */
const GLANCE = 1.9;
/** The stroke that puffs the body's edge out, so its outline reads as soft fur. */
const PUFF = 5;
/** How high the body hops while thinking, in the 0..100 box. */
const HOP = 8;
const BREATH_MS = 1700;
const HOP_MS = 300;

export interface MascotProps {
  /** Width and height, in pixels. */
  size: number;
  /** The body's outline, a path in the 0..100 box. */
  body: string;
  /** The body's colour: the primary by default. */
  color?: string;
  /** The eyes' colour: the background by default, so they read as cut-outs. */
  eyeColor?: string;
  /** While its answer is written: the body hops and its eyes look down at the page. */
  thinking?: boolean;
  /** Its name, for the people who can't see it. Empty marks it decorative. */
  label?: string;
}

interface EyeProps {
  cx: number;
  cy: number;
  size: number;
  sclera: string;
  pupil: string;
  lookX: SharedValue<number>;
  lookY: SharedValue<number>;
  blink: SharedValue<number>;
}

/** One eye: a sclera that blinks, and a pupil that glances about inside it. */
function Eye({ cx, cy, size, sclera, pupil, lookX, lookY, blink }: EyeProps) {
  const unit = size / 100;
  const eyeStyle = useAnimatedStyle(() => ({ transform: [{ scaleY: blink.value }] }));
  const pupilStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: lookX.value * GLANCE * unit },
      { translateY: lookY.value * GLANCE * unit },
    ],
  }));
  const eyeSize = EYE_RADIUS * 2 * unit;
  const pupilSize = PUPIL_RADIUS * 2 * unit;

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          left: (cx - EYE_RADIUS) * unit,
          top: (cy - EYE_RADIUS) * unit,
          width: eyeSize,
          height: eyeSize,
          borderRadius: eyeSize / 2,
          backgroundColor: sclera,
          alignItems: 'center',
          justifyContent: 'center',
        },
        eyeStyle,
      ]}
    >
      <Animated.View
        style={[
          {
            width: pupilSize,
            height: pupilSize,
            borderRadius: pupilSize / 2,
            backgroundColor: pupil,
          },
          pupilStyle,
        ]}
      />
    </Animated.View>
  );
}

/** The flat mascot: its body in a colour, its eyes cut out and alive. The fallback where a coat can't be drawn. */
export function FlatMascot({ size, body, color, eyeColor, thinking = false, label }: MascotProps) {
  const colors = useColors();
  const unit = size / 100;
  const breath = useSharedValue(0);
  const hop = useSharedValue(0);
  const writing = useSharedValue(0);
  const lookX = useSharedValue(0);
  const lookY = useSharedValue(0);
  const blink = useSharedValue(1);
  const thinkingRef = useRef(thinking);

  // Breathing, always; the hop's landing cycle, used while writing.
  useEffect(() => {
    breath.value = withRepeat(
      withSequence(
        withTiming(1, { duration: BREATH_MS / 2, easing: Easing.inOut(Easing.quad) }),
        withTiming(0, { duration: BREATH_MS / 2, easing: Easing.inOut(Easing.quad) }),
      ),
      -1,
      false,
    );
    hop.value = withRepeat(
      withSequence(
        withTiming(1, { duration: HOP_MS, easing: Easing.out(Easing.quad) }),
        withTiming(0, { duration: HOP_MS, easing: Easing.in(Easing.quad) }),
      ),
      -1,
      false,
    );
    return () => {
      cancelAnimation(breath);
      cancelAnimation(hop);
    };
  }, [breath, hop]);

  // Writing: the hop starts, the eyes look down at the page; back to rest, they glance about.
  useEffect(() => {
    thinkingRef.current = thinking;
    writing.value = withTiming(thinking ? 1 : 0, { duration: 220 });
    if (thinking) {
      lookX.value = withTiming(0.4, { duration: 200 });
      lookY.value = withTiming(1, { duration: 200 });
    }
  }, [thinking, writing, lookX, lookY]);

  // Glances: at rest, the pupils wander; while writing, they stay on the page.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const glance = () => {
      if (thinkingRef.current) {
        lookX.value = withTiming(0.3 + Math.random() * 0.3, { duration: 260 });
        lookY.value = withTiming(0.8 + Math.random() * 0.2, { duration: 260 });
      } else {
        lookX.value = withTiming(Math.random() * 2 - 1, {
          duration: 260,
          easing: Easing.out(Easing.quad),
        });
        lookY.value = withTiming(Math.random() * 1.4 - 0.7, {
          duration: 260,
          easing: Easing.out(Easing.quad),
        });
      }
      timer = setTimeout(glance, 1300 + Math.random() * 2300);
    };
    timer = setTimeout(glance, 600);
    return () => clearTimeout(timer);
  }, [lookX, lookY]);

  // Blinks, now and then.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const doBlink = () => {
      blink.value = withSequence(
        withTiming(0.1, { duration: 80 }),
        withTiming(1, { duration: 120 }),
      );
      timer = setTimeout(doBlink, 2600 + Math.random() * 2600);
    };
    timer = setTimeout(doBlink, 1800);
    return () => clearTimeout(timer);
  }, [blink]);

  const bodyStyle = useAnimatedStyle(() => {
    const writingNow = writing.value;
    const resting = 1 - writingNow;
    const breathing = breath.value;
    const landing = hop.value;
    return {
      transform: [
        {
          translateY: resting * -breathing * 1.2 * unit + writingNow * -landing * HOP * unit,
        },
        {
          scaleX:
            resting * (1 + 0.012 * breathing) +
            writingNow * interpolate(landing, [0, 1], [1.06, 0.95]),
        },
        {
          scaleY:
            resting * (1 + 0.025 * breathing) +
            writingNow * interpolate(landing, [0, 1], [0.93, 1.05]),
        },
      ],
    };
  });

  const bodyColor = color ?? colors.accent;
  return (
    <Animated.View
      style={[{ width: size, height: size }, bodyStyle]}
      accessible={label !== undefined && label !== ''}
      accessibilityRole="image"
      accessibilityLabel={label || undefined}
    >
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Path
          d={body}
          fill={bodyColor}
          stroke={bodyColor}
          strokeWidth={PUFF}
          strokeLinejoin="round"
        />
        <Circle cx={36} cy={28} r={5} fill="#ffffff" fillOpacity={0.22} />
        <Circle cx={31} cy={53} r={4.5} fill="#ffffff" fillOpacity={0.2} />
        <Circle cx={69} cy={53} r={4.5} fill="#ffffff" fillOpacity={0.2} />
      </Svg>
      {EYES.map((eye) => (
        <Eye
          key={`${eye.cx}`}
          cx={eye.cx}
          cy={eye.cy}
          size={size}
          sclera={eyeColor ?? colors.background}
          pupil={colors.text}
          lookX={lookX}
          lookY={lookY}
          blink={blink}
        />
      ))}
    </Animated.View>
  );
}

/**
 * The platform's mascot: its fluffy coat where the device can draw it (see @ismou-workspace/mascot),
 * the flat one otherwise. Its body is the primary, its eyes the background, as on the web.
 */
export function Mascot({ size, body, color, eyeColor, thinking = false, label }: MascotProps) {
  const colors = useColors();
  const props = {
    size,
    body,
    color: color ?? colors.accent,
    eyeColor: eyeColor ?? colors.background,
    thinking,
    label,
  };
  const flat = <FlatMascot {...props} />;
  return (
    <FurBoundary fallback={flat}>
      <FurMascot {...props} fallback={flat} />
    </FurBoundary>
  );
}

/**
 * Catches a fluffy coat that throws while rendering: the screen that shows the mascot must not
 * crash with it, the flat mascot takes its place.
 */
class FurBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.warn('Mascot: the fluffy coat failed, drawing flat', error);
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
