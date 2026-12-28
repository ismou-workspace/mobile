import {
  codeOf,
  getAccount,
  getInstalledApps,
  type IsmouAccount,
  type IsmouAppName,
  missingPermissions,
  openApp,
  RELEASES_URL,
} from '@ismou-workspace/mobile-account';
import {
  checkSession,
  forgetRequest,
  returnToApp,
  signInAgain,
  signOut,
} from '@ismou-workspace/mobile-authenticator';
import { setEnabled } from '@ismou-workspace/mobile-notifications';
import {
  AppIcon,
  Avatar,
  accountAvatarUri,
  Button,
  confirm,
  Notice,
  Row,
  RowGroup,
  SettingRow,
  Text,
  useToast,
} from '@ismou-workspace/mobile-ui';
import { useSharedMessages } from '@ismou-workspace/translations/react';
import { GearSixIcon, SignOutIcon } from 'phosphor-react-native';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NotificationsSection } from './notifications-section';
import { useMessages } from './translations';

/** Whether the account's sign-in holds, as far as the server says. */
type Session = 'checking' | 'valid' | 'ended' | 'unreachable';

const APPS = [
  { id: 'artemis', name: 'Artemis' },
  { id: 'contacts', name: 'Contacts' },
  { id: 'pass', name: 'Pass' },
] as const;

/**
 * The signed-in account: who it is, where, the phone's apps, notifications and the way out. When
 * an app asks the person to allow a permission (`returnTo`: the app, `scope`: which one), the
 * notice shows only while the account lacks it: once allowed, the request is gone.
 */
export function AccountScreen({
  account: given,
  returnTo,
  scope,
}: {
  account: IsmouAccount;
  returnTo: string | null;
  scope: string | null;
}) {
  const t = useMessages();
  const shared = useSharedMessages();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const [session, setSession] = useState<Session>('checking');
  const [installed, setInstalled] = useState<IsmouAppName[]>();
  const [busy, setBusy] = useState(false);
  // What the account allowed changes on the core's consent: read again after each sign-in.
  const [account, setAccount] = useState(given);
  useEffect(() => setAccount(given), [given]);
  const missing = missingPermissions(scope, account.granted);
  const appName = returnTo && missing.length > 0 ? t.ismou.apps[returnTo] : undefined;

  const check = useCallback(() => {
    checkSession().then(
      (holds) => setSession(holds ? 'valid' : 'ended'),
      (error: unknown) => setSession(codeOf(error) === 'SIGNED_OUT' ? 'checking' : 'unreachable'),
    );
    void getInstalledApps().then(setInstalled);
  }, []);

  useEffect(() => {
    check();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    return () => subscription.remove();
  }, [check]);

  /**
   * Signs in again at the same server, allowing the app's permission (`scope`) if one was asked,
   * then goes back to the app that asked, if one did.
   */
  const signInAgainNow = async () => {
    setBusy(true);
    try {
      await signInAgain(scope);
      setSession('valid');
      // Answered: the request is over, here and when the Ismou app is opened again.
      await forgetRequest().catch(() => undefined);
      const fresh = await getAccount().catch(() => null);
      if (fresh) setAccount(fresh);
      if (returnTo) await returnToApp(returnTo).catch(() => undefined);
    } catch (error) {
      if (codeOf(error) !== 'CANCELLED') {
        toast({ message: t.signIn.errors.failed(error instanceof Error ? error.message : '') });
      }
    } finally {
      setBusy(false);
    }
  };

  const askSignOut = () =>
    confirm({
      title: t.account.signOutTitle,
      text: t.account.signOutText,
      confirmLabel: t.account.signOut,
      cancelLabel: shared.common.cancel,
      onConfirm: () => {
        // Nothing of the account stays on screen: the checks and the connection stop first.
        setEnabled(false)
          .then(signOut)
          .catch(() => toast({ message: t.account.signOutFailed }));
      },
    });

  return (
    <ScrollView
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + 28, paddingBottom: insets.bottom + 28 },
      ]}
    >
      <View style={styles.identity}>
        <Avatar
          name={account.displayName}
          uri={accountAvatarUri(account.server, account.accountId, 88)}
          seed={account.accountId}
          size={88}
        />
        <Text variant="title" style={styles.center}>
          {account.displayName}
        </Text>
        <Text variant="small">{account.name}</Text>
        <Text variant="small">{account.server}</Text>
      </View>

      {session === 'ended' ? (
        <Notice
          tone="coral"
          title={t.account.ended.title}
          text={t.account.ended.text}
          action={{ label: t.account.ended.action, onPress: () => void signInAgainNow() }}
        />
      ) : session === 'unreachable' ? (
        <Notice
          title={t.account.offline.title}
          text={t.account.offline.text}
          action={{ label: t.account.offline.action, onPress: check }}
        />
      ) : appName ? (
        <Notice
          tone="blue"
          title={t.account.asked.title(appName)}
          text={t.account.asked.text(appName)}
          action={{ label: t.account.asked.action, onPress: () => void signInAgainNow() }}
        />
      ) : null}

      <RowGroup title={t.account.apps}>
        {APPS.map((app) => {
          const here = installed?.includes(app.id);
          return (
            <Row
              key={app.id}
              media={<AppIcon app={app.id} size={44} />}
              title={app.name}
              detail={installed && !here ? t.account.absent : undefined}
              end={
                installed ? (
                  <View style={styles.end}>
                    <Button
                      label={here ? t.account.open : t.account.get}
                      variant="mist"
                      size="small"
                      onPress={() =>
                        void (here ? openApp(app.id) : Linking.openURL(RELEASES_URL)).catch(() =>
                          toast({ message: t.account.openFailed }),
                        )
                      }
                    />
                  </View>
                ) : undefined
              }
            />
          );
        })}
      </RowGroup>

      <NotificationsSection server={account.server} />

      <RowGroup title={t.account.group}>
        <SettingRow
          icon={GearSixIcon}
          title={t.account.settings}
          detail={t.account.onTheWeb}
          chevron
          onPress={() => void Linking.openURL(`${account.server.replace(/\/+$/, '')}/settings`)}
        />
        <SettingRow
          icon={SignOutIcon}
          title={t.account.signOut}
          danger
          disabled={busy}
          onPress={askSignOut}
        />
      </RowGroup>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 8 },
  identity: { alignItems: 'center', gap: 4, paddingBottom: 28 },
  center: { textAlign: 'center', paddingTop: 8 },
  end: { paddingRight: 4 },
});
