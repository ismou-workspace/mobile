import {
  createMascot,
  type Mascot as MascotPlayer,
  platformDefinition,
} from '@ismou-workspace/mascot';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { useColors } from './theme';

/*
 * The platform's mascot: the candy look of the web's, drawn frame by frame by `@ismou-workspace/mascot`.
 * Its light and shadow are filters on its own body, so they move with it. Idle or thinking. Its clock
 * ticks while mounted, so the eyes glance about and blink, and stops on unmount.
 */

const FRAMES_PER_SECOND = 12;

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
  // Each mascot animates on its own: its own eases and clock.
  const [mascot] = useState<MascotPlayer>(() => createMascot(platformDefinition()));
  const [started] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000 / FRAMES_PER_SECOND);
    return () => {
      clearInterval(timer);
      mascot.reset();
    };
  }, [mascot]);

  const xml = mascot.frame({
    time: (now - started) / 1000,
    now,
    state: thinking ? 'thinking' : 'idle',
    size,
    color: color ?? colors.accent,
    eyeColor: eyeColor ?? colors.background,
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
