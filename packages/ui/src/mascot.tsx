import { type AvatarDefinition, renderAvatarSvg, validateAvatar } from 'open-bot-avatar';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import definitionJson from './mascot/mascot.definition.json';
import { useColors } from './theme';

/*
 * The platform's mascot: open-bot-avatar's shape, drawn flat (no depth) as an SVG, idle or
 * thinking. Its clock ticks while mounted, so the eyes glance about and blink, and stops on unmount.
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
    </View>
  );
}
