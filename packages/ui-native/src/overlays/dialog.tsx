import { useEffect } from 'react';
import { BackHandler, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ZoomIn } from 'react-native-reanimated';
import { Button, ButtonRow } from '../components/button';
import { Text } from '../components/text';
import { messages } from '../i18n';
import { radius, scrim, space, useTheme } from '../theme/theme';
import { Portal } from './portal';

export type ConfirmDialogProps = {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel: string;
  /** What it confirms removes or ends something: its button in danger. */
  destructive?: boolean;
  /** The action under way: its button spins. */
  loading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
};

/** Asks before something that can't be taken back: a card over a scrim, Cancel and the action. */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  destructive = false,
  loading = false,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  const { ink } = useTheme();

  useEffect(() => {
    if (!open) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => subscription.remove();
  }, [open, onClose]);

  if (!open) return null;
  return (
    <Portal>
      <Animated.View
        entering={FadeIn.duration(160)}
        exiting={FadeOut.duration(120)}
        style={[StyleSheet.absoluteFill, styles.center, { backgroundColor: scrim }]}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          accessibilityLabel={messages.close}
          onPress={onClose}
        />
        <Animated.View
          accessibilityViewIsModal
          accessibilityRole="alert"
          entering={ZoomIn.duration(200).withInitialValues({ transform: [{ scale: 0.94 }] })}
          style={[styles.card, { backgroundColor: ink.popover }]}
        >
          <View style={styles.text}>
            <Text variant="heading">{title}</Text>
            {description ? (
              <Text variant="body" tone="muted">
                {description}
              </Text>
            ) : null}
          </View>
          <ButtonRow>
            <Button label={messages.cancel} variant="ghost" onPress={onClose} />
            <Button
              label={confirmLabel}
              variant={destructive ? 'danger' : 'primary'}
              loading={loading}
              onPress={onConfirm}
            />
          </ButtonRow>
        </Animated.View>
      </Animated.View>
    </Portal>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center', padding: space.lg },
  card: {
    width: '100%',
    maxWidth: 400,
    borderRadius: radius.xl,
    padding: space.lg,
    gap: space.lg,
  },
  text: { gap: space.sm },
});
