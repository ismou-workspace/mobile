import { signOut } from '@ismou-workspace/mobile-account';
import { type ReactNode, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useAccount } from '../app/context';
import { Badge } from '../components/feedback';
import { AccountAvatar } from '../components/marks';
import { Text } from '../components/text';
import { messages } from '../i18n';
import { DeviceMobile, Globe, SignOut } from '../icons';
import { Panel, useEndInset } from '../layout/canvas';
import { SettingsGroup, SettingsRow } from '../layout/rows';
import { Screen } from '../layout/screen';
import { ConfirmDialog } from '../overlays/dialog';
import { showToast } from '../overlays/toast';
import { gutter, space } from '../theme/theme';

/**
 * The device's account: who it is, at which Ismou, the apps sharing it, and signing out (of every
 * app at once, after asking). `children`: the app's own rows, between them.
 */
export function AccountScreen({ onBack, children }: { onBack: () => void; children?: ReactNode }) {
  const account = useAccount();
  const endInset = useEndInset();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const host = (() => {
    try {
      return new URL(account.server).host;
    } catch {
      return account.server;
    }
  })();

  const confirm = () => {
    setBusy(true);
    signOut()
      .catch(() => showToast(messages.failed, 'danger'))
      .finally(() => {
        setBusy(false);
        setConfirming(false);
      });
  };

  return (
    <Screen title={messages.account.title} onBack={onBack}>
      <Panel>
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: endInset }]}>
          <View style={styles.identity}>
            <AccountAvatar account={account} size={88} />
            <View style={styles.names}>
              <Text variant="title" align="center">
                {account.displayName}
              </Text>
              <Text variant="body" tone="muted" align="center">
                {account.name}
              </Text>
            </View>
            <Badge icon={Globe} label={host} />
          </View>
          <SettingsGroup label={messages.account.thisPhone}>
            <SettingsRow
              icon={DeviceMobile}
              title={messages.account.sharedTitle}
              description={messages.account.sharedDescription}
            />
            {children}
          </SettingsGroup>
          <SettingsGroup>
            <SettingsRow
              icon={SignOut}
              title={messages.account.signOut}
              destructive
              onPress={() => setConfirming(true)}
            />
          </SettingsGroup>
        </ScrollView>
      </Panel>
      <ConfirmDialog
        open={confirming}
        title={messages.account.signOutTitle}
        description={messages.account.signOutDescription}
        confirmLabel={messages.account.signOut}
        destructive
        loading={busy}
        onConfirm={confirm}
        onClose={() => setConfirming(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: gutter, gap: space.lg },
  identity: { alignItems: 'center', gap: space.md, paddingVertical: space.lg },
  names: { gap: space.xs },
});
