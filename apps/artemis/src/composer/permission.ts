import { confirm } from '@ismou-workspace/mobile-ui';
import { Linking } from 'react-native';
import type { en } from '@/translations/en';

/** Android no longer asks: only the phone's settings can allow it. */
export function askSettings(title: string, t: typeof en.composer): void {
  confirm({
    title,
    confirmLabel: t.openSettings,
    cancelLabel: t.cancel,
    onConfirm: () => void Linking.openSettings(),
  });
}
