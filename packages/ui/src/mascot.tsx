import { type AvatarDefinition, renderAvatarSvg, validateAvatar } from 'open-bot-avatar';
import { useEffect, useId, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, Ellipse, RadialGradient, Stop, SvgXml } from 'react-native-svg';
import definitionJson from './mascot/mascot.definition.json';
import { useColors } from './theme';

/*
 * The platform's mascot: open-bot-avatar's shape, drawn flat (no depth) as an SVG, idle or
 * thinking. Its clock ticks while mounted, so the eyes glance about and blink, and stops on unmount.
 * A soft white highlight sits at its upper left, as on the web (the 2.5D look), drawn over the body
 * and not clipped to it.
 */

const FRAMES_PER_SECOND = 12;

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
  // One gradient per mascot: a screen draws several. Colons out, for url().
  const highlightId = `mascot-highlight-${useId().replace(/:/g, '')}`;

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
      {/* The 2.5D highlight, over the body's upper left. Not clipped to the body: it moves with it. */}
      <View
        pointerEvents="none"
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        style={StyleSheet.absoluteFill}
      >
        <Svg viewBox="0 0 100 100" width={size} height={size}>
          <Defs>
            <RadialGradient id={highlightId} cx="50%" cy="50%" rx="50%" ry="50%" fx="50%" fy="50%">
              <Stop offset="0" stopColor="white" stopOpacity="0.35" />
              <Stop offset="0.7" stopColor="white" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Ellipse
            cx={36}
            cy={30}
            rx={14}
            ry={8}
            rotation={-25}
            origin="36, 30"
            fill={`url(#${highlightId})`}
          />
        </Svg>
      </View>
    </View>
  );
}
