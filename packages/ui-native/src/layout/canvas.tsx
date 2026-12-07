import { type ReactNode, useId } from 'react';
import { ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { gutter, radius, space, useTheme } from '../theme/theme';

/**
 * The page's canvas (`canvas-wash`): mostly grey with the app's primary in it, two wide, faint
 * washes of the primary far in its corners, so the white panels seem to float over colour. Only the
 * canvas has it: never a control, a card or a mark.
 */
export function Canvas({ children, style }: { children?: ReactNode; style?: ViewStyle }) {
  const { primary } = useTheme();
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <View style={[styles.fill, { backgroundColor: primary.canvas }, style]}>
      <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <RadialGradient id={`${id}end`} cx="100%" cy="0%" rx="120%" ry="60%" fx="100%" fy="0%">
            <Stop
              offset="0"
              stopColor={primary.washEnd.color}
              stopOpacity={primary.washEnd.opacity}
            />
            <Stop offset="0.7" stopColor={primary.washEnd.color} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id={`${id}start`} cx="0%" cy="100%" rx="110%" ry="55%" fx="0%" fy="100%">
            <Stop
              offset="0"
              stopColor={primary.washStart.color}
              stopOpacity={primary.washStart.opacity}
            />
            <Stop offset="0.7" stopColor={primary.washStart.color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id}end)`} />
        <Rect width="100%" height="100%" fill={`url(#${id}start)`} />
      </Svg>
      {children}
    </View>
  );
}

/**
 * Where a screen's content sits: a white panel on the canvas, its top corners round, running under
 * the system's navigation bar. It scrolls inside (a list, `PanelScroll`).
 */
export function Panel({ children, style }: { children?: ReactNode; style?: ViewStyle }) {
  const { ink } = useTheme();
  return <View style={[styles.panel, { backgroundColor: ink.panel }, style]}>{children}</View>;
}

/** A panel's content that scrolls: a form, a screen of settings, its blocks `lg` apart. */
export function PanelScroll({ children }: { children?: ReactNode }) {
  const end = useEndInset();
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[styles.scroll, { paddingBottom: end }]}
    >
      {children}
    </ScrollView>
  );
}

/** The space a scrolling panel leaves at its end: the navigation bar, and some room past it. */
export function useEndInset(extra: number = space.lg): number {
  return useSafeAreaInsets().bottom + extra;
}

/** Blocks one above the other, `gap` between them (the design system's `Stack`). */
export function Stack({
  children,
  gap = 'md',
  align,
  style,
}: {
  children: ReactNode;
  gap?: keyof typeof space;
  align?: ViewStyle['alignItems'];
  style?: ViewStyle;
}) {
  return <View style={[{ gap: space[gap], alignItems: align }, style]}>{children}</View>;
}

/** Things side by side, `gap` between them, centred on one line (the design system's `Inline`). */
export function Inline({
  children,
  gap = 'sm',
  justify,
  wrap = false,
  style,
}: {
  children: ReactNode;
  gap?: keyof typeof space;
  justify?: ViewStyle['justifyContent'];
  /** Onto more lines when they don't fit on one (badges, chips). */
  wrap?: boolean;
  style?: ViewStyle;
}) {
  return (
    <View
      style={[
        styles.inline,
        { gap: space[gap], justifyContent: justify, flexWrap: wrap ? 'wrap' : 'nowrap' },
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  panel: {
    flex: 1,
    marginHorizontal: space.sm,
    borderTopLeftRadius: radius['2xl'],
    borderTopRightRadius: radius['2xl'],
    overflow: 'hidden',
  },
  inline: { flexDirection: 'row', alignItems: 'center' },
  scroll: { padding: gutter, gap: space.lg },
});
