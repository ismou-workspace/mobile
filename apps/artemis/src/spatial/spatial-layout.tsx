import {
  awaitSidewaysScrolls,
  useSidewaysScrolls,
  useSwipeLocked,
} from '@ismou-workspace/mobile-ui';
import { useFocusEffect } from 'expo-router';
import { type ReactNode, useCallback, useEffect, useMemo } from 'react';
import { BackHandler, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { showPage, spatialState, useSpatialState } from './store';

/** The sidebar's width: a share of the screen, and never wider than this. */
const SIDEBAR_MAX_WIDTH = 320;
const SIDEBAR_SHARE = 0.86;
/** How dark the veil under the sidebar gets, at its most. */
const VEIL_OPACITY = 0.32;
/** How far a drag must go sideways before it is a swipe, and how far off the vertical it may drift. */
const ACTIVE_OFFSET = 12;
const FAIL_OFFSET_Y = 14;
/** The swipe's projected distance from its speed: a fast flick goes on to the next page. */
const FLICK_SECONDS = 0.22;

const SPRING = { damping: 28, stiffness: 300, mass: 0.9, overshootClamping: true };

export interface SpatialLayoutProps {
  sidebar: ReactNode;
  home: ReactNode;
  panel: ReactNode;
}

/**
 * Artemis's screen, on one axis `x` (in pixels): the home at rest at 0; a swipe to the right, or the
 * sidebar's button, lays the sidebar over the home (`x` runs to its width, the home stays put, a
 * veil darkens it); a swipe to the left, or a side chat's opening, slides the home and the panel
 * (`x` to minus the screen's width, once something is in the panel). A tap on the veil closes the
 * sidebar. The Android back button goes from the other pages to the home first.
 */
export function SpatialLayout({ sidebar, home, panel }: SpatialLayoutProps) {
  const { width } = useWindowDimensions();
  const sidebarWidth = Math.min(SIDEBAR_MAX_WIDTH, Math.round(width * SIDEBAR_SHARE));
  const { page, panel: target } = useSpatialState();
  const locked = useSwipeLocked();
  const scrolls = useSidewaysScrolls();

  const x = useSharedValue(page === 'sidebar' ? sidebarWidth : page === 'panel' ? -width : 0);
  const start = useSharedValue(0);
  const panelOpen = useSharedValue(target !== null);

  useEffect(() => {
    panelOpen.value = target !== null;
  }, [target, panelOpen]);

  // A page brought in front by a tap, a back or a settled swipe: the layout goes to its position.
  useEffect(() => {
    const rest = page === 'sidebar' ? sidebarWidth : page === 'panel' ? -width : 0;
    x.value = withSpring(rest, SPRING);
  }, [page, sidebarWidth, width, x]);

  const pan = useMemo(() => {
    const gesture = Gesture.Pan()
      .enabled(!locked)
      .activeOffsetX([-ACTIVE_OFFSET, ACTIVE_OFFSET])
      .failOffsetY([-FAIL_OFFSET_Y, FAIL_OFFSET_Y])
      .onBegin(() => {
        start.value = x.value;
      })
      .onUpdate((event) => {
        const lowest = panelOpen.value ? -width : 0;
        const next = start.value + event.translationX;
        x.value = Math.min(sidebarWidth, Math.max(lowest, next));
      })
      .onEnd((event) => {
        const projected = x.value + event.velocityX * FLICK_SECONDS;
        // The rest position nearest the projected one, among those reachable from here.
        const rests = panelOpen.value ? [-width, 0, sidebarWidth] : [0, sidebarWidth];
        let nearest = rests[0];
        for (const rest of rests) {
          if (Math.abs(projected - rest) < Math.abs(projected - nearest)) nearest = rest;
        }
        x.value = withSpring(nearest, SPRING);
        const next = nearest === sidebarWidth ? 'sidebar' : nearest === 0 ? 'home' : 'panel';
        runOnJS(showPage)(next);
      });
    return awaitSidewaysScrolls(gesture, scrolls);
  }, [locked, scrolls, sidebarWidth, width, panelOpen, start, x]);

  // The strip holds the home and the panel: it moves only when the panel comes in or out.
  const stripStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: Math.max(-width, Math.min(0, x.value)) }],
  }));
  // The sidebar slides over the home, from its left edge to the screen's.
  const sidebarStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: Math.max(-sidebarWidth, Math.min(0, x.value - sidebarWidth)) }],
  }));
  const veilStyle = useAnimatedStyle(() => ({
    opacity: VEIL_OPACITY * Math.max(0, Math.min(1, x.value / sidebarWidth)),
  }));

  // Android's back: the pages other than the home go back to it first, before the app closes.
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        if (spatialState().page === 'home') return false;
        showPage('home');
        return true;
      });
      return () => subscription.remove();
    }, []),
  );

  return (
    <View style={styles.viewport}>
      <GestureDetector gesture={pan}>
        <View style={StyleSheet.absoluteFill}>
          <Animated.View style={[styles.strip, { width: 2 * width }, stripStyle]}>
            <View style={{ width }}>{home}</View>
            <View style={{ width }}>{panel}</View>
          </Animated.View>
          <Animated.View
            pointerEvents={page === 'sidebar' ? 'auto' : 'none'}
            style={[StyleSheet.absoluteFill, styles.veil, veilStyle]}
          >
            <Pressable style={StyleSheet.absoluteFill} onPress={() => showPage('home')} />
          </Animated.View>
          <Animated.View style={[styles.sidebar, { width: sidebarWidth }, sidebarStyle]}>
            {sidebar}
          </Animated.View>
        </View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  viewport: { flex: 1, overflow: 'hidden' },
  strip: { position: 'absolute', top: 0, bottom: 0, left: 0, flexDirection: 'row' },
  veil: { backgroundColor: '#000000' },
  sidebar: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    shadowColor: '#000000',
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 4, height: 0 },
    elevation: 8,
  },
});
