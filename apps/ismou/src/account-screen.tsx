import {
  codeOf,
  getAccount,
  type IsmouAccount,
  missingPermissions,
} from '@ismou-workspace/mobile-account';
import {
  checkSession,
  forgetRequest,
  returnToApp,
  signInAgain,
  signOut,
} from '@ismou-workspace/mobile-authenticator';
import {
  AccountAvatar,
  Banner,
  Button,
  confirm,
  ListRow,
  notify,
  SectionHeader,
  Text,
  useColors,
} from '@ismou-workspace/mobile-ui';
import { useSharedMessages } from '@ismou-workspace/translations/react';
import { GlobeIcon } from 'phosphor-react-native';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, AppState, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useMessages } from './translations';

/** Whether the account's sign-in holds, as far as the core says. */
type Session = 'checking' | 'valid' | 'ended' | 'unreachable';

/**
 * The signed-in account: who it is, where, and the way out. If its sign-in ended at the core
 * (revoked, or the Ismou was reinstalled), it says so and signs in again. When an app asks the
 * person to allow a permission (`returnTo`: the app, `scope`: which one), the banner shows only
 * while the account lacks that permission: once allowed, the request is gone.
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
  const colors = useColors();
  const t = useMessages();
  const shared = useSharedMessages();
  const [session, setSession] = useState<Session>('checking');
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
  }, []);

  useEffect(() => {
    check();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    return () => subscription.remove();
  }, [check]);

  /**
   * Signs in again at the same Ismou, allowing the app's permission (`scope`) if one was asked, then
   * goes back to the app that asked, if one did.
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
        notify(error instanceof Error && error.message ? error.message : t.signIn.failedUnknown);
      }
    } finally {
      setBusy(false);
    }
  };

  const askSignOut = () =>
    confirm({
      title: t.account.signOutTitle,
      message: t.account.signOutDescription,
      confirmLabel: t.account.signOut,
      cancelLabel: shared.common.cancel,
      onConfirm: () => {
        signOut().catch(() => notify(t.account.signOutFailed));
      },
    });

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.identity}>
          <AccountAvatar coreUrl={account.server} accountId={account.accountId} size={88} />
          <Text style={styles.name} numberOfLines={2}>
            {account.displayName}
          </Text>
          <Text style={[styles.email, { color: colors.muted }]} numberOfLines={1}>
            {account.name}
          </Text>
        </View>

        {session === 'ended' ? (
          <Banner
            tone="danger"
            title={t.account.ended.title}
            message={t.account.ended.description}
            action={{ label: t.account.ended.action, onPress: () => void signInAgainNow(), busy }}
          />
        ) : appName ? (
          <Banner
            title={t.account.asked.title(appName)}
            message={t.account.asked.description}
            action={{ label: t.account.asked.action, onPress: () => void signInAgainNow(), busy }}
          />
        ) : null}

        <View style={styles.group}>
          <SectionHeader label={t.account.signedIn} />
          <ListRow title={t.account.address} description={account.server} icon={GlobeIcon} />
          {session === 'checking' ? (
            <View style={styles.checking} accessibilityLabel={t.account.checking}>
              <ActivityIndicator size="small" color={colors.accent} />
            </View>
          ) : session === 'unreachable' ? (
            <Text style={[styles.note, { color: colors.muted }]}>{t.account.unreachable}</Text>
          ) : (
            <Text style={[styles.note, { color: colors.muted }]}>{t.account.apps}</Text>
          )}
        </View>
      </ScrollView>
      <View style={styles.footer}>
        <Button label={t.account.signOut} tone="destructive" onPress={askSignOut} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { flexGrow: 1, padding: 24, gap: 28 },
  identity: { alignItems: 'center', gap: 6, paddingTop: 24 },
  name: { fontSize: 22, fontWeight: '600', textAlign: 'center', marginTop: 8 },
  email: { fontSize: 14 },
  group: { gap: 8 },
  checking: { paddingVertical: 8, alignItems: 'center' },
  note: { fontSize: 13, lineHeight: 18, paddingHorizontal: 12 },
  footer: { padding: 24 },
});
