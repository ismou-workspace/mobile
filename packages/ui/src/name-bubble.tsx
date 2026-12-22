import { useEffect, useRef, useState } from 'react';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { StatusLine } from './status-line';
import { Text } from './text';
import { useColors } from './theme';

/** How long the bubble takes from one size to the next, and a status to fade. */
const GLIDE_MS = 300;
const GLIDE = { duration: GLIDE_MS, easing: Easing.out(Easing.cubic) };
/** Built once: a new entering object on each render would start the animation again. */
const APPEAR = FadeIn.duration(GLIDE_MS);
/** The widest a name or a status may be, and the bubble's padding at its sides. */
const TEXT_WIDTH = 220;
const PADDING = 10;
const WIDEST = TEXT_WIDTH + PADDING * 2;

export interface NameBubbleProps {
  /** Who it names: an assistant. */
  name: string;
  /** What they are doing now, under the name; none while idle. */
  status?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * A small floating bubble naming an assistant, under its mascot (as the web's). While a `status` is
 * given, the bubble grows to hold it under the name: its width and height glide from one size to the
 * next, and each new status fades in. The status fades out as the bubble closes over it. No motion
 * when the system asks for less.
 */
export function NameBubble({ name, status, style }: NameBubbleProps) {
  const colors = useColors();
  const still = useReducedMotion();
  // The last status, kept while it fades out.
  const last = useRef(status);
  if (status !== undefined) last.current = status;
  const shown = status !== undefined;

  const [measured, setMeasured] = useState(false);
  const width = useSharedValue(0);
  const height = useSharedValue(0);
  const opacity = useSharedValue(shown ? 1 : 0);
  useEffect(() => {
    opacity.value = still ? Number(shown) : withTiming(Number(shown), GLIDE);
  }, [shown, still, opacity]);
  const sizeStyle = useAnimatedStyle(() => ({ width: width.value, height: height.value }));
  const statusStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <View
      style={[
        styles.bubble,
        { backgroundColor: colors.background, borderColor: colors.border },
        style,
      ]}
    >
      <Animated.View style={[styles.clip, sizeStyle]}>
        {/* Laid out apart from the bubble, at its own size, which the bubble then takes. */}
        <View style={styles.measure}>
          <View
            style={styles.content}
            onLayout={(event) => {
              const size = event.nativeEvent.layout;
              // Not animated to its first size: only from one size to another.
              const glide = measured && !still;
              width.value = glide ? withTiming(size.width, GLIDE) : size.width;
              height.value = glide ? withTiming(size.height, GLIDE) : size.height;
              setMeasured(true);
            }}
          >
            <Text numberOfLines={1} style={styles.name}>
              {name}
            </Text>
            <Animated.View
              accessibilityElementsHidden={!shown}
              importantForAccessibility={shown ? 'auto' : 'no-hide-descendants'}
              // Out of the flow while there is none: the bubble is its name's size.
              style={[styles.status, !shown && styles.gone, statusStyle]}
            >
              {last.current === undefined ? null : (
                <Animated.View key={last.current} entering={APPEAR}>
                  <StatusLine pulsing={shown}>{last.current}</StatusLine>
                </Animated.View>
              )}
            </Animated.View>
          </View>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  bubble: {
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    shadowColor: '#000000',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  clip: { overflow: 'hidden' },
  // Centred on the bubble, as wide as the widest it may be, so its content is never squeezed.
  measure: {
    position: 'absolute',
    top: 0,
    left: '50%',
    width: WIDEST,
    marginLeft: -WIDEST / 2,
    alignItems: 'center',
  },
  content: { alignItems: 'center', paddingHorizontal: PADDING, paddingVertical: 3 },
  name: { maxWidth: TEXT_WIDTH, fontSize: 12, fontWeight: '600' },
  status: { maxWidth: TEXT_WIDTH, alignItems: 'center', paddingTop: 2 },
  gone: { position: 'absolute', top: '100%' },
});
