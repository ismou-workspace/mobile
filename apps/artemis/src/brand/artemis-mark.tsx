import { BrandMark, NameBubble, useColors } from '@ismou-workspace/mobile-ui';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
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

/**
 * The home bar's emblem: Artemis's mascot, and under it the bubble naming it, which grows to hold
 * what it does now while it is busy.
 */
export function ArtemisEmblem({ active = false, status }: { active?: boolean; status?: string }) {
  const t = useMessages();
  return (
    <View style={styles.emblem}>
      <View style={styles.mark}>
        <ArtemisMark size={112} active={active} />
      </View>
      <NameBubble name={t.layout.appName} status={status} style={styles.label} />
    </View>
  );
}

const styles = StyleSheet.create({
  emblem: { alignItems: 'center' },
  // Over the bubble: `elevation` too, or Android draws the bubble, which has one, above it.
  mark: { zIndex: 1, elevation: 3 },
  // The mascot's foot stands on it: the body ends 82px down the 112px picture, the bubble starts 4px above.
  label: { marginTop: -34 },
});
