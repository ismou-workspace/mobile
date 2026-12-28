import {
  getInstalledApps,
  type IsmouAppName,
  openApp,
  useIsmouAccount,
} from '@ismou-workspace/mobile-account';
import { type AppIconId, Launcher } from '@ismou-workspace/mobile-ui';
import { useLocale } from '@ismou-workspace/translations/react';
import { useEffect, useState } from 'react';
import { Linking } from 'react-native';
import { en, fr } from './launcher-messages';

/** The phone's apps, in the launcher's order; Ismou's own drawing is the settings' gear. */
const APPS: readonly { id: IsmouAppName; icon: AppIconId; name: string }[] = [
  { id: 'artemis', icon: 'artemis', name: 'Artemis' },
  { id: 'contacts', icon: 'contacts', name: 'Contacts' },
  { id: 'pass', icon: 'pass', name: 'Pass' },
  { id: 'ismou', icon: 'settings', name: 'Ismou' },
];

/**
 * The launcher of the bar's app button: the phone's Ismou apps, asked of the phone and not of the
 * server, and the way to the web.
 */
export function IsmouLauncher({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const t = useLocale().startsWith('fr') ? fr : en;
  const account = useIsmouAccount();
  const [installed, setInstalled] = useState<IsmouAppName[]>();
  // Looked at each time it opens: an app may have just been installed.
  useEffect(() => {
    if (visible) void getInstalledApps().then(setInstalled);
  }, [visible]);
  const server = account?.server;
  return (
    <Launcher
      visible={visible}
      onClose={onClose}
      apps={APPS.map((app) => ({
        id: app.icon,
        name: app.name,
        absent: installed && !installed.includes(app.id) ? t.absent : undefined,
        onPress: () => void openApp(app.id),
      }))}
      web={server ? { label: t.web, onPress: () => void Linking.openURL(server) } : undefined}
    />
  );
}
