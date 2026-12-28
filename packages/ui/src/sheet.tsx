import { useSharedMessages } from '@ismou-workspace/translations/react';
import { type ReactNode, useCallback, useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { duration, easing, useStill } from './motion';
import { Text } from './text';
import { colors, radii, shadows } from './tokens';

/** How far down a drag goes, or how fast it flicks, to close the sheet. */
const CLOSE_DISTANCE = 100;
const CLOSE_VELOCITY = 800;

export interface SheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  /** Stays above the scrolled content: a search field. */
  head?: ReactNode;
  /** Stays under it: the buttons. */
  foot?: ReactNode;
  /** A share of the screen it always takes; else as tall as its content. */
  height?: number;
  /** 8 from the edges, all corners round: a decision. */
  floating?: boolean;
  /** `false` for content that scrolls itself (a list). */
  scrolls?: boolean;
  children?: ReactNode;
}

/**
 * A surface rising from the bottom: a handle, drag or back to close, its content scrolling inside,
 * above the keyboard.
 */
export function Sheet({
  visible,
  onClose,
  title,
  head,
  foot,
  height,
  floating = false,
  scrolls = true,
  children,
}: SheetProps) {
  const shared = useSharedMessages();
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const still = useStill();
  // The Modal stays while the sheet leaves.
  const [mounted, setMounted] = useState(visible);
  const open = useSharedValue(0);
  const drag = useSharedValue(0);
  const unmount = useCallback(() => setMounted(false), []);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      drag.value = 0;
    }
    open.value = withTiming(
      visible ? 1 : 0,
      { duration: duration.move, easing: easing.move },
      (done) => {
        if (done && !visible) scheduleOnRN(unmount);
      },
    );
  }, [visible, open, drag, unmount]);

  const pan = Gesture.Pan()
    .activeOffsetY(8)
    .onUpdate((event) => {
      drag.value = Math.max(0, event.translationY);
    })
    .onEnd((event) => {
      if (event.translationY > CLOSE_DISTANCE || event.velocityY > CLOSE_VELOCITY) {
        scheduleOnRN(onClose);
      } else {
        drag.value = withTiming(0, { duration: duration.quick });
      }
    });

  const veil = useAnimatedStyle(() => ({ opacity: open.value }));
  const body = useAnimatedStyle(() =>
    still
      ? { opacity: open.value }
      : { transform: [{ translateY: (1 - open.value) * window.height + drag.value }] },
  );
  const bottom = floating ? Math.max(insets.bottom, 8) : insets.bottom;

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <GestureHandlerRootView style={styles.fill}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.veil, veil]}>
          <Pressable
            style={styles.fill}
            onPress={onClose}
            accessibilityLabel={shared.common.close}
          />
        </Animated.View>
        <KeyboardAvoidingView
          behavior="padding"
          pointerEvents="box-none"
          style={[styles.place, { paddingTop: insets.top + 8 }]}
        >
          <Animated.View
            accessibilityViewIsModal
            style={[
              styles.sheet,
              floating ? [styles.floating, { marginBottom: bottom }] : { paddingBottom: bottom },
              height ? { height: window.height * height } : null,
              body,
            ]}
          >
            <GestureDetector gesture={pan}>
              <View>
                <View style={styles.handle} />
                {title ? (
                  <Text variant="subtitle" accessibilityRole="header" style={styles.title}>
                    {title}
                  </Text>
                ) : null}
              </View>
            </GestureDetector>
            {head}
            {scrolls ? (
              <ScrollView
                style={styles.scroll}
                contentContainerStyle={styles.content}
                keyboardShouldPersistTaps="handled"
              >
                {children}
              </ScrollView>
            ) : (
              <View style={styles.fill}>{children}</View>
            )}
            {foot ? <View style={styles.foot}>{foot}</View> : null}
          </Animated.View>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  veil: { backgroundColor: 'rgba(23,18,31,0.4)' },
  place: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    maxHeight: '100%',
    backgroundColor: colors.white,
    borderTopLeftRadius: radii.box,
    borderTopRightRadius: radii.box,
    boxShadow: shadows.front,
  },
  floating: { marginHorizontal: 8, borderRadius: radii.box, paddingBottom: 8 },
  handle: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.track,
    marginTop: 8,
    marginBottom: 16,
  },
  title: { paddingHorizontal: 16, paddingBottom: 8 },
  scroll: { flexGrow: 0, flexShrink: 1 },
  content: { paddingHorizontal: 8, paddingBottom: 8 },
  foot: { flexDirection: 'row', gap: 8, padding: 8 },
});
