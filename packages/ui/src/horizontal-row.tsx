import { type ReactNode, useEffect, useMemo } from 'react';
import { Pressable, StyleSheet, type ViewStyle } from 'react-native';
import { Gesture, GestureDetector, ScrollView } from 'react-native-gesture-handler';
import { registerSidewaysScroll } from './gestures';

/**
 * A row that scrolls sideways inside a message (pictures, a code block): the drawer's swipe waits
 * for its scroll. Its content sits in a press of its own: without it, a touch on plain content
 * makes the message's long press the touch's responder, whose view then takes the moves from
 * the scroll on Android. A long press on the row is the message's (`onLongPress`).
 */
export function HorizontalRow({
  children,
  gap,
  contentStyle,
  onLongPress,
}: {
  children: ReactNode;
  gap?: number;
  contentStyle?: ViewStyle;
  onLongPress?: () => void;
}) {
  const scroll = useMemo(() => Gesture.Native(), []);
  useEffect(() => registerSidewaysScroll(scroll), [scroll]);

  return (
    <GestureDetector gesture={scroll}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.scroll}>
        <Pressable
          onLongPress={onLongPress}
          delayLongPress={400}
          style={[styles.row, gap ? { gap } : undefined, contentStyle]}
        >
          {children}
        </Pressable>
      </ScrollView>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  // Never taller than its content, nor narrower than the room it has.
  scroll: { flexGrow: 0, width: '100%' },
  row: { flexDirection: 'row' },
});
