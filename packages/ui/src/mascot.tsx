import { type AvatarDefinition, renderAvatarSvg, validateAvatar } from 'open-bot-avatar';
import { useEffect, useId, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, {
  ClipPath,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
  SvgXml,
} from 'react-native-svg';
import definitionJson from './mascot/mascot.definition.json';
import { useColors } from './theme';

/*
 * The platform's mascot: open-bot-avatar's shape as an SVG, idle or thinking. Its clock ticks while
 * mounted, so the eyes glance about and blink, and stops on unmount. Light sits on its edges, as on
 * the web (the near-3D look): a shaded side, a rim light along the top-left, a glint, all clipped to
 * the body's outline and drawn over it.
 */

const FRAMES_PER_SECOND = 12;

const BODY_PATH = definitionJson.body.path;

const checked = validateAvatar(definitionJson);
if (!checked.ok) throw new Error(`Invalid mascot definition: ${checked.errors.join('; ')}`);
const DEFINITION: AvatarDefinition = checked.value;

export interface MascotProps {
  /** Width and height, in pixels. */
  size: number;
  /** The body's colour: the primary by default. */
  color?: string;
  /** The eyes' colour: the background by default, so they read as cut-outs. */
  eyeColor?: string;
  /** While its answer is written: the body hops and its eyes look down at the page. */
  thinking?: boolean;
  /** Its name, for the people who can't see it. Empty marks it decorative. */
  label?: string;
}

/** The platform's mascot: its body in the primary, its eyes the background, as on the web. */
export function Mascot({ size, color, eyeColor, thinking = false, label }: MascotProps) {
  const colors = useColors();
  const [time, setTime] = useState(0);
  // Ids of its own per mascot: a screen draws several, each with its gradients. Colons out, for url().
  const id = useId().replace(/:/g, '');
  const bodyId = `mascot-body-${id}`;
  const shadeId = `mascot-shade-${id}`;
  const rimId = `mascot-rim-${id}`;
  const glintId = `mascot-glint-${id}`;

  useEffect(() => {
    const started = Date.now();
    const timer = setInterval(
      () => setTime((Date.now() - started) / 1000),
      1000 / FRAMES_PER_SECOND,
    );
    return () => clearInterval(timer);
  }, []);

  const xml = renderAvatarSvg(DEFINITION, {
    depth: 0,
    color: color ?? colors.accent,
    eyeColor: eyeColor ?? colors.background,
    state: thinking ? 'thinking' : 'idle',
    time,
    size,
  });

  return (
    <View
      style={{ width: size, height: size }}
      accessible={label !== undefined && label !== ''}
      accessibilityRole="image"
      accessibilityLabel={label || undefined}
    >
      <SvgXml xml={xml} width={size} height={size} />
      {/* The light on the edges, over the body and clipped to its outline. */}
      <View
        pointerEvents="none"
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        style={StyleSheet.absoluteFill}
      >
        <Svg viewBox="0 0 100 100" width={size} height={size}>
          <Defs>
            <ClipPath id={bodyId}>
              <Path d={BODY_PATH} />
            </ClipPath>
            <RadialGradient id={shadeId} cx="38%" cy="34%" rx="72%" ry="72%" fx="38%" fy="34%">
              <Stop offset="0.55" stopColor="black" stopOpacity="0" />
              <Stop offset="1" stopColor="black" stopOpacity="0.3" />
            </RadialGradient>
            <LinearGradient id={rimId} x1="0%" y1="0%" x2="100%" y2="100%">
              <Stop offset="0" stopColor="white" stopOpacity="0.95" />
              <Stop offset="0.4" stopColor="white" stopOpacity="0" />
              <Stop offset="0.8" stopColor="white" stopOpacity="0" />
              <Stop offset="1" stopColor="white" stopOpacity="0.4" />
            </LinearGradient>
            <RadialGradient id={glintId} cx="50%" cy="50%" rx="50%" ry="50%" fx="50%" fy="50%">
              <Stop offset="0" stopColor="white" stopOpacity="0.6" />
              <Stop offset="0.7" stopColor="white" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <G clipPath={`url(#${bodyId})`}>
            <Rect width={100} height={100} fill={`url(#${shadeId})`} />
            {/* A stroke centred on the outline: only its inner half shows, a light on the edge. */}
            <Path d={BODY_PATH} fill="none" stroke={`url(#${rimId})`} strokeWidth={8} />
            <Ellipse
              cx={34}
              cy={28}
              rx={13}
              ry={7}
              rotation={-25}
              origin="34, 28"
              fill={`url(#${glintId})`}
            />
          </G>
        </Svg>
      </View>
    </View>
  );
}
