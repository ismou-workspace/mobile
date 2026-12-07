import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../components/text';
import { CheckCircle, Info, WarningCircle } from '../icons';
import { radius, space, useTheme } from '../theme/theme';

export type ToastTone = 'neutral' | 'success' | 'danger';

type Toast = { id: number; message: string; tone: ToastTone };

let next = 0;
const listeners = new Set<(toast: Toast) => void>();

/** Tells, for a moment, how an action went: a card at the bottom of the screen. */
export function showToast(message: string, tone: ToastTone = 'neutral') {
  const toast = { id: next++, message, tone };
  for (const listener of listeners) listener(toast);
}

const DURATION = 3500;

/** Where toasts show: mounted once, by `IsmouApp`. */
export function ToastViewport() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<Toast | null>(null);

  useEffect(() => {
    listeners.add(setToast);
    return () => {
      listeners.delete(setToast);
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), DURATION);
    return () => clearTimeout(timer);
  }, [toast]);

  const IconComponent =
    toast?.tone === 'success' ? CheckCircle : toast?.tone === 'danger' ? WarningCircle : Info;
  const color =
    toast?.tone === 'success'
      ? theme.tone('success').solid
      : toast?.tone === 'danger'
        ? theme.tone('danger').solid
        : theme.primary.solid;

  return (
    <View pointerEvents="box-none" style={[styles.viewport, { bottom: insets.bottom + space.md }]}>
      {toast ? (
        <Animated.View
          key={toast.id}
          accessibilityLiveRegion="polite"
          entering={FadeInDown.duration(220)}
          exiting={FadeOutDown.duration(160)}
          style={[styles.toast, { backgroundColor: theme.ink.popover }]}
        >
          <IconComponent size={20} color={color} weight="fill" />
          <Text variant="smallLabel" style={styles.text}>
            {toast.message}
          </Text>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  viewport: { position: 'absolute', left: space.md, right: space.md, alignItems: 'center' },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    maxWidth: 480,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: radius.xl,
    elevation: 6,
    shadowColor: '#0d111b',
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
  },
  text: { flexShrink: 1 },
});
