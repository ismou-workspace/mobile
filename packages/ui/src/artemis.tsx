import {
  ARTEMIS_EYES,
  ARTEMIS_GAZES,
  ARTEMIS_VIEW_BOX,
  type ArtemisState,
  blinkAt,
  thinkingGaze,
  typingGaze,
} from '@ismou-workspace/mascot';
import { useEffect, useState } from 'react';
import { Image, type ImageSourcePropType, StyleSheet, View } from 'react-native';
import Svg, { G, Rect } from 'react-native-svg';
import { useStill } from './motion';

const PORTRAIT: ImageSourcePropType = require('@ismou-workspace/mascot/artemis.png');

/** Often enough for a blink of a few hundred milliseconds. */
const FRAME_MS = 50;

export type { ArtemisState };

/** The time, ticking while her eyes move by themselves. */
function useClock(running: boolean): number {
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setNow(Date.now()), FRAME_MS);
    return () => clearInterval(timer);
  }, [running]);
  return running ? now : 0;
}

/**
 * Artemis: a picture that never changes shape, and two eyes that move. She is the only thing with
 * volume, with eyes, and with pink.
 */
export function Artemis({
  state = 'waits',
  size = 60,
  typed = 0,
  label,
}: {
  state?: ArtemisState;
  size?: number;
  /** While she listens: how much is written, which her eyes run along. */
  typed?: number;
  /** What a screen reader calls her; nothing when a name beside her says it. */
  label?: string;
}) {
  const still = useStill();
  const now = useClock(!still && state !== 'asleep');
  const rest = ARTEMIS_GAZES[state];
  const moving =
    state === 'listens' ? typingGaze(typed) : state === 'thinks' && now ? thinkingGaze(now) : rest;
  const open = state === 'asleep' || !now ? rest.open : blinkAt(now);
  return (
    <View
      style={{ width: size, height: size }}
      accessible={label !== undefined}
      accessibilityRole="image"
      accessibilityLabel={label}
      importantForAccessibility={label === undefined ? 'no-hide-descendants' : 'yes'}
    >
      <Image source={PORTRAIT} style={styles.fill} />
      <Svg style={StyleSheet.absoluteFill} viewBox={ARTEMIS_VIEW_BOX}>
        <G fill={ARTEMIS_EYES.colour} x={moving.x} y={moving.y}>
          {ARTEMIS_EYES.rects.map((eye) => (
            // Closing, an eye shrinks towards its middle, its round ends flattening with it.
            <Rect
              key={eye.x}
              x={eye.x}
              y={eye.y + (eye.height * (1 - open)) / 2}
              width={eye.width}
              height={eye.height * open}
              rx={eye.rx}
              ry={eye.rx * open}
            />
          ))}
        </G>
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({ fill: { width: '100%', height: '100%' } });
