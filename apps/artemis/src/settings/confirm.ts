import { notify } from '@ismou-workspace/mobile-ui';
import { Alert } from 'react-native';

/** Asks before something that can't be undone: `onConfirm` runs on the destructive button. */
export function confirm({
  title,
  message,
  confirmLabel,
  cancelLabel,
  onConfirm,
}: {
  title: string;
  message?: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
}): void {
  Alert.alert(title, message, [
    { text: cancelLabel, style: 'cancel' },
    { text: confirmLabel, style: 'destructive', onPress: onConfirm },
  ]);
}

/** Tells what failed, and why when the server said. */
export function notifyFailure(title: string, error: unknown): void {
  notify(error instanceof Error && error.message ? `${title}: ${error.message}` : title);
}
