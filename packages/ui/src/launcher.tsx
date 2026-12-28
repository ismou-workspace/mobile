import { useSharedMessages } from '@ismou-workspace/translations/react';
import { StyleSheet, View } from 'react-native';
import { AppIcon, type AppIconId } from './app-icon';
import { Link } from './link';
import { Press } from './pressable';
import { Sheet } from './sheet';
import { Text } from './text';

export interface LauncherApp {
  id: AppIconId;
  name: string;
  onPress: () => void;
  /** Dimmed, this said under its name: it isn't on the phone. */
  absent?: string;
}

/** The phone's Ismou apps, four a row, and the way to the web. */
export function Launcher({
  visible,
  onClose,
  apps,
  web,
}: {
  visible: boolean;
  onClose: () => void;
  apps: readonly LauncherApp[];
  web?: { label: string; onPress: () => void };
}) {
  const t = useSharedMessages().ui.launcher;
  return (
    <Sheet visible={visible} onClose={onClose} title={t.apps}>
      <View style={styles.grid}>
        {apps.map((app) => (
          <Press
            key={app.id}
            onPress={() => {
              onClose();
              app.onPress();
            }}
            disabled={app.absent !== undefined}
            accessibilityLabel={app.absent ? `${app.name}, ${app.absent}` : app.name}
            style={[styles.app, app.absent ? styles.absent : null]}
          >
            <AppIcon app={app.id} size={56} />
            <Text variant="small" style={styles.name}>
              {app.name}
            </Text>
            {app.absent ? (
              <Text variant="small" style={styles.name}>
                {app.absent}
              </Text>
            ) : null}
          </Press>
        ))}
      </View>
      {web ? (
        <Link
          center
          label={web.label}
          onPress={() => {
            onClose();
            web.onPress();
          }}
        />
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingBottom: 8 },
  app: { width: '25%', alignItems: 'center', gap: 4, paddingVertical: 8 },
  absent: { opacity: 0.45 },
  name: { textAlign: 'center' },
});
