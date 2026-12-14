import { codeOf, type IsmouAccount } from '@ismou-workspace/mobile-account';
import {
  checkSession,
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
 * (revoked, or the Ismou was reinstalled), it says so and signs in again; so it does when an app
 * asks the person to (`returnTo`: the app needs a permission it never had, `scope`: which one).
 */
export function AccountScreen({
  account,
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
  const appName = returnTo ? t.ismou.apps[returnTo] : undefined;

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
