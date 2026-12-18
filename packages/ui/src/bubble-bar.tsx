import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from './theme';

/*
 * A home's bar, floating over its content: a round white bubble at each end (a button each), and an
 * emblem centred over them, bigger than the bubbles and without a container of its own. The content
 * fades under it (the app's gradient), so nothing is cut off hard.
 */

/** A bubble's diameter, below the status bar. */
export const BUBBLE_SIZE = 52;
/** The bar's top padding under the status bar, above its bubbles. */
const TOP_PADDING = 8;

export interface BubbleBarProps {
  /** The bubble at the start: a `BarBubble`. */
  start: ReactNode;
  /** The bubble at the end: a `BarBubble`. */
  end: ReactNode;
  /** Centred over the bubbles' row; may be taller than it. Never touched: it sits under the touches. */
  emblem?: ReactNode;
}

/** The bar: its bubbles on the row, the emblem over them. Floats; takes no space. */
export function BubbleBar({ start, end, emblem }: BubbleBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={[styles.root, { paddingTop: insets.top + TOP_PADDING }]}>
      <View style={styles.row}>
        <View style={styles.slot}>{start}</View>
        <View style={styles.slot}>{end}</View>
        <View pointerEvents="none" style={styles.emblem}>
          {emblem}
        </View>
      </View>
    </View>
  );
}

/** A round white bubble of the bar, holding an icon: a button, named for screen readers. */
export function BarBubble({
  label,
  onPress,
  children,
}: {
  label: string;
  onPress: () => void;
  children: ReactNode;
}) {
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [
        styles.bubble,
        {
          backgroundColor: pressed ? colors.surface : colors.background,
          borderColor: colors.border,
        },
      ]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { paddingHorizontal: 16 },
  row: {
    height: BUBBLE_SIZE,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  slot: { width: BUBBLE_SIZE, height: BUBBLE_SIZE },
  // Absolute over the row's middle: the emblem's own height spills above and below the bubbles.
  emblem: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: BUBBLE_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bubble: {
    width: BUBBLE_SIZE,
    height: BUBBLE_SIZE,
    borderRadius: BUBBLE_SIZE / 2,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
});
