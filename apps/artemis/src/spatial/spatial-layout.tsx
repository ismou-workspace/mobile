import {
  awaitSidewaysScrolls,
  useSidewaysScrolls,
  useSwipeLocked,
} from '@ismou-workspace/mobile-ui';
import { useFocusEffect } from 'expo-router';
import { type ReactNode, useCallback, useEffect, useMemo } from 'react';
import { BackHandler, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { type Page, showPage, spatialState, useSpatialState } from './store';

/** The sidebar's width: a share of the screen, and never wider than this. */
const SIDEBAR_MAX_WIDTH = 320;
const SIDEBAR_SHARE = 0.86;
/** How far a drag must go sideways before it is a page's swipe, and how far off the vertical it may drift. */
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
 * Artemis's three pages side by side, one strip: the sidebar, the home, the panel on the right.
 * The home is in front at rest; a swipe to the right shows the sidebar, a swipe to the left the
 * panel (once something is in it). Opening a conversation slides the panel in, as a tap does. The
 * Android back button goes from the other pages to the home first.
 */
export function SpatialLayout({ sidebar, home, panel }: SpatialLayoutProps) {
  const { width } = useWindowDimensions();
  const sidebarWidth = Math.min(SIDEBAR_MAX_WIDTH, Math.round(width * SIDEBAR_SHARE));
  const { page, panel: target } = useSpatialState();
  const locked = useSwipeLocked();
  const scrolls = useSidewaysScrolls();

  // The strip's position for the page in front: the home starts one sidebar in, the panel one page further.
  const position =
    page === 'sidebar' ? 0 : page === 'home' ? -sidebarWidth : -(sidebarWidth + width);

  const translate = useSharedValue(position);
  const start = useSharedValue(0);
  const panelOpen = useSharedValue(target !== null);

  useEffect(() => {
    panelOpen.value = target !== null;
  }, [target, panelOpen]);

  // A page brought in front by a tap, a back or a settled swipe: the strip goes to its position.
  useEffect(() => {
    translate.value = withSpring(position, SPRING);
  }, [position, translate]);

  const pan = useMemo(() => {
    const gesture = Gesture.Pan()
      .enabled(!locked)
      .activeOffsetX([-ACTIVE_OFFSET, ACTIVE_OFFSET])
      .failOffsetY([-FAIL_OFFSET_Y, FAIL_OFFSET_Y])
      .onBegin(() => {
        start.value = translate.value;
      })
      .onUpdate((event) => {
        const lowest = panelOpen.value ? -(sidebarWidth + width) : -sidebarWidth;
        const next = start.value + event.translationX;
        translate.value = Math.min(0, Math.max(lowest, next));
      })
      .onEnd((event) => {
        const projected = translate.value + event.velocityX * FLICK_SECONDS;
        // The page nearest the projected position, among those reachable from here.
        let page: Page = 'home';
        let position = -sidebarWidth;
        let distance = Math.abs(projected - position);
        if (Math.abs(projected) < distance) {
          page = 'sidebar';
          position = 0;
          distance = Math.abs(projected);
        }
        const panelPosition = -(sidebarWidth + width);
        if (panelOpen.value && Math.abs(projected - panelPosition) < distance) {
          page = 'panel';
          position = panelPosition;
        }
        translate.value = withSpring(position, SPRING);
        runOnJS(showPage)(page);
      });
    return awaitSidewaysScrolls(gesture, scrolls);
  }, [locked, scrolls, sidebarWidth, width, panelOpen, start, translate]);

  const stripStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translate.value }],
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
        <Animated.View style={[styles.strip, { width: sidebarWidth + 2 * width }, stripStyle]}>
          <View style={{ width: sidebarWidth }}>{sidebar}</View>
          <View style={{ width }}>{home}</View>
          <View style={{ width }}>{panel}</View>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  viewport: { flex: 1, overflow: 'hidden' },
  strip: { position: 'absolute', top: 0, bottom: 0, left: 0, flexDirection: 'row' },
});
