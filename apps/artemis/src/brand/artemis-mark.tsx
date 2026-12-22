import { BrandMark, StatusLine, Text, useColors } from '@ismou-workspace/mobile-ui';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  FadeIn,
  FadeOut,
  LinearTransition,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useMessages } from '@/translations';

/** How high the mascot hops while Artemis writes, and how long one hop takes. */
const HOP_PX = 4;
const HOP_MS = 600;

/**
 * Artemis's mascot, flat: the static picture (no frame-by-frame drawing), so it costs nothing while
 * idle. While `active` (an answer is written), it bobs on the UI thread, unless motion is reduced.
 */
export function ArtemisMark({ size, active = false }: { size: number; active?: boolean }) {
  const colors = useColors();
  const still = useReducedMotion();
  const hop = useSharedValue(0);

  useEffect(() => {
    if (!active || still) {
      cancelAnimation(hop);
      hop.value = withTiming(0, { duration: HOP_MS });
      return;
    }
    hop.value = withRepeat(
      withSequence(
        withTiming(-HOP_PX, { duration: HOP_MS, easing: Easing.inOut(Easing.quad) }),
        withTiming(0, { duration: HOP_MS, easing: Easing.inOut(Easing.quad) }),
      ),
      -1,
    );
    return () => cancelAnimation(hop);
  }, [active, still, hop]);

  const style = useAnimatedStyle(() => ({ transform: [{ translateY: hop.value }] }));
  return (
    <Animated.View style={style}>
      <BrandMark size={size} tint={colors.accent} />
    </Animated.View>
  );
}

/** How long the name bubble takes to grow to a status line, and the status line to appear. */
const GROW_MS = 260;
// Built once: a layout or entering prop that is a new object on each render makes Reanimated start
// the animation again, so the bubble would re-animate at every render.
const GROW = LinearTransition.duration(GROW_MS);
const APPEAR = FadeIn.duration(GROW_MS);
const DISAPPEAR = FadeOut.duration(GROW_MS / 2);

/**
 * The home bar's emblem: Artemis's mascot, and under it a white bubble naming it. While Artemis is
 * busy, the bubble holds what it does now, centred under the name: the bubble grows to fit it.
 */
export function ArtemisEmblem({ active = false, status }: { active?: boolean; status?: string }) {
  const colors = useColors();
  const t = useMessages();
  // The bubble's widest width while a status shows: it only grows then, so a status changing its
  // words (a few times a second, as the answer streams) doesn't re-animate the bubble's width.
  const [floor, setFloor] = useState(0);
  useEffect(() => {
    if (!status) setFloor(0);
  }, [status]);
  return (
    <View style={styles.emblem}>
      <View style={styles.mark}>
        <ArtemisMark size={112} active={active} />
      </View>
      <Animated.View
        layout={GROW}
        onLayout={(event) => {
          const { width } = event.nativeEvent.layout;
          if (status && width > floor) setFloor(width);
        }}
        style={[
          styles.label,
          { minWidth: floor, backgroundColor: colors.background, borderColor: colors.border },
        ]}
      >
        <Text style={styles.labelText}>{t.layout.appName}</Text>
        {status ? (
          <Animated.View entering={APPEAR} exiting={DISAPPEAR} layout={GROW} style={styles.status}>
            <StatusLine pulsing>{status}</StatusLine>
          </Animated.View>
        ) : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  emblem: { alignItems: 'center' },
  // Over the bubble: `elevation` too, or Android draws the bubble, which has one, above it.
  mark: { zIndex: 1, elevation: 3 },
  // The mascot's foot stands on it: the body ends 82px down the 112px picture, the bubble starts 4px above.
  // Clipped to the bubble, so the status line grows out of it, never over it.
  label: {
    marginTop: -34,
    maxWidth: 240,
    alignItems: 'center',
    overflow: 'hidden',
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 10,
    paddingVertical: 3,
    shadowColor: '#000000',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  labelText: { fontSize: 12, fontWeight: '600' },
  // The status line under the name: centred, a little apart, as the bubble grows to hold it.
  status: { alignItems: 'center', paddingTop: 2 },
});
