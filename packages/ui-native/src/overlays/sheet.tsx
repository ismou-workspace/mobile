import { type ReactNode, useEffect, useState } from 'react';
import { BackHandler, Dimensions, Pressable, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { Text } from '../components/text';
import { messages } from '../i18n';
import type { Icon } from '../icons';
import { radius, scrim, space, useTheme } from '../theme/theme';
import { Portal } from './portal';

const OPEN = { duration: 280, easing: Easing.out(Easing.cubic) };
const CLOSE = { duration: 200, easing: Easing.in(Easing.cubic) };

export type SheetProps = {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
};

/**
 * A sheet rising from the bottom over a scrim: its options, or a short form. A tap on the scrim,
 * Back, or dragging it down closes it; it rides above the keyboard.
 */
export function Sheet({ open, onClose, children }: SheetProps) {
  const { ink } = useTheme();
  const insets = useSafeAreaInsets();
  const keyboard = useReanimatedKeyboardAnimation();
  // Mounted while it slides away, then gone.
  const [mounted, setMounted] = useState(open);
  const height = useSharedValue(Dimensions.get('window').height);
  // How far down the sheet is: its height when hidden, 0 when open.
  const offset = useSharedValue(Dimensions.get('window').height);

  useEffect(() => {
    if (open) {
      if (mounted) offset.value = withTiming(0, OPEN);
      else setMounted(true);
    } else if (mounted) {
      offset.value = withTiming(height.value, CLOSE, (done) => {
        if (done) scheduleOnRN(setMounted, false);
      });
    }
  }, [open, mounted, offset, height]);

  useEffect(() => {
    if (!open) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => subscription.remove();
  }, [open, onClose]);

  const drag = Gesture.Pan()
    .activeOffsetY(12)
    .failOffsetX([-24, 24])
    .onChange((event) => {
      offset.value = Math.max(0, offset.value + event.changeY);
    })
    .onEnd((event) => {
      if (offset.value > height.value * 0.3 || event.velocityY > 900) scheduleOnRN(onClose);
      else offset.value = withSpring(0, { damping: 30, stiffness: 300 });
    });

  const scrimStyle = useAnimatedStyle(() => ({
    opacity: interpolate(offset.value, [0, height.value], [1, 0], 'clamp'),
  }));
  const sheetStyle = useAnimatedStyle(() => ({
    transform: [
      // Above the keyboard: its height, less the navigation bar it covers.
      {
        translateY: offset.value + keyboard.height.value + insets.bottom * keyboard.progress.value,
      },
    ],
  }));

  if (!mounted) return null;
  return (
    <Portal>
      <View style={StyleSheet.absoluteFill}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: scrim }, scrimStyle]}>
          <Pressable
            style={StyleSheet.absoluteFill}
            accessibilityLabel={messages.close}
            onPress={onClose}
          />
        </Animated.View>
        <GestureDetector gesture={drag}>
          <Animated.View
            accessibilityViewIsModal
            onLayout={(event) => {
              height.value = event.nativeEvent.layout.height;
            }}
            style={[
              styles.sheet,
              { backgroundColor: ink.popover, paddingBottom: insets.bottom + space.md },
              sheetStyle,
            ]}
          >
            <View style={[styles.grabber, { backgroundColor: ink.border }]} />
            {children}
          </Animated.View>
        </GestureDetector>
      </View>
    </Portal>
  );
}

export type SheetAction = {
  label: string;
  icon: Icon;
  onPress: () => void;
  /** Removes something: in danger. */
  destructive?: boolean;
};

/** A sheet of actions on a thing (a file): who it is on top, then what can be done with it. */
export function ActionSheet({
  open,
  onClose,
  header,
  actions,
}: {
  open: boolean;
  onClose: () => void;
  /** Who the actions are about: an `Identity`, a title. */
  header?: ReactNode;
  actions: SheetAction[];
}) {
  const theme = useTheme();
  const danger = theme.tone('danger').foreground;
  return (
    <Sheet open={open} onClose={onClose}>
      {header ? (
        <View style={[styles.header, { borderBottomColor: theme.ink.border }]}>{header}</View>
      ) : null}
      <View style={styles.actions}>
        {actions.map(({ label, icon: IconComponent, onPress, destructive }) => (
          <Pressable
            key={label}
            accessibilityRole="button"
            onPress={() => {
              onClose();
              onPress();
            }}
            style={({ pressed }) => [
              styles.action,
              pressed && { backgroundColor: theme.ink.accent },
            ]}
          >
            <IconComponent size={22} color={destructive ? danger : theme.ink.foreground} />
            <Text variant="label" color={destructive ? danger : undefined}>
              {label}
            </Text>
          </Pressable>
        ))}
      </View>
    </Sheet>
  );
}

/** A sheet's title, and what it asks, over its form. */
export function SheetTitle({ title, description }: { title: string; description?: string }) {
  return (
    <View style={styles.title}>
      <Text variant="heading">{title}</Text>
      {description ? (
        <Text variant="small" tone="muted">
          {description}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingTop: space.sm,
    paddingHorizontal: space.sm,
  },
  grabber: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: radius.pill,
    marginBottom: space.sm,
  },
  header: {
    paddingHorizontal: space.md,
    paddingTop: space.xs,
    paddingBottom: space.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  actions: { paddingTop: space.sm },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    height: 52,
    paddingHorizontal: space.md,
    borderRadius: radius.md,
  },
  title: { gap: space.xs, paddingHorizontal: space.md, paddingTop: space.xs },
});
