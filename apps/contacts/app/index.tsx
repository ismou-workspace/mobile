import { signIn, useIsmouAccount } from '@ismou-workspace/mobile-account';
import {
  disableSync,
  enableSync,
  getSyncStatus,
  SYNC_AUTHORITIES,
  type SyncStatus,
  syncNow,
} from '@ismou-workspace/mobile-native-core';
import {
  BrandMark,
  Button,
  ListRow,
  notify,
  SectionHeader,
  Switch,
  Text,
  useColors,
} from '@ismou-workspace/mobile-ui';
import { AddressBookIcon, ArrowsClockwiseIcon } from 'phosphor-react-native';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, PermissionsAndroid, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useMessages } from '../src/translations';

/** Android's contacts: the authority its sync adapter answers for. */
const AUTHORITY = SYNC_AUTHORITIES.contacts;

/** What the sync reads and writes in the phone's contacts. */
const CONTACT_PERMISSIONS = [
  PermissionsAndroid.PERMISSIONS.READ_CONTACTS,
  PermissionsAndroid.PERMISSIONS.WRITE_CONTACTS,
];

/** Asks for the contacts permissions, once; true when they are granted. */
async function ensureContactPermissions(): Promise<boolean> {
  const granted = await PermissionsAndroid.requestMultiple(CONTACT_PERMISSIONS);
  return CONTACT_PERMISSIONS.every(
    (permission) => granted[permission] === PermissionsAndroid.RESULTS.GRANTED,
  );
}

export default function ContactsScreen() {
  const colors = useColors();
  const t = useMessages();
  const account = useIsmouAccount();
  const [status, setStatus] = useState<SyncStatus | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    setStatus(await getSyncStatus(AUTHORITY));
  }, []);

  useEffect(() => {
    if (account) void refresh();
  }, [account, refresh]);

  // Follows a sync while it runs.
  const syncing = status?.syncing ?? false;
  useEffect(() => {
    if (!syncing) return;
    const timer = setInterval(() => void refresh(), 2000);
    return () => clearInterval(timer);
  }, [syncing, refresh]);

  /** Runs an action, one at a time; a failure is said, a cancelled sign-in is not. */
  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    try {
      await action();
    } catch (error) {
      if ((error as { code?: string }).code !== 'CANCELLED') notify(t.contacts.actionFailed);
    } finally {
      setBusy(false);
      await refresh().catch(() => undefined);
    }
  };

  const toggleSync = (on: boolean) =>
    run(async () => {
      if (!on) {
        await disableSync(AUTHORITY);
        return;
      }
      if (!(await ensureContactPermissions())) {
        notify(t.contacts.permissionDenied);
        return;
      }
      await enableSync(AUTHORITY);
      await syncNow(AUTHORITY);
    });

  const syncAgain = () =>
    run(async () => {
      if (!(await ensureContactPermissions())) {
        notify(t.contacts.permissionDenied);
        return;
      }
      await syncNow(AUTHORITY);
    });

  const signInAgain = () =>
    run(async () => {
      await signIn();
    });

  if (account === undefined) {
    return (
      <View style={[styles.screen, styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  if (account === null) {
    return (
      <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
        <View style={[styles.center, styles.body]}>
          <BrandMark size={120} />
          <Text style={styles.title}>{t.contacts.welcome}</Text>
          <Text style={[styles.description, { color: colors.muted }]}>{t.contacts.signInHint}</Text>
        </View>
        <View style={styles.footer}>
          <Button label={t.contacts.signIn} onPress={() => void signInAgain()} busy={busy} />
        </View>
      </SafeAreaView>
    );
  }

  const when = status?.lastSyncAt ? new Date(status.lastSyncAt).toLocaleString() : null;
  const summary = status?.syncing
    ? t.contacts.syncing
    : status?.lastError
      ? t.contacts.failed(status.lastError)
      : [
          when ? t.contacts.lastSync(when) : t.contacts.neverSynced,
          status?.count != null ? t.contacts.count(status.count) : null,
        ]
          .filter(Boolean)
          .join(' · ');

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={styles.list}>
      <SectionHeader label={t.contacts.account(account.displayName)} />
      <ListRow
        title={t.contacts.syncTitle}
        description={t.contacts.syncDescription}
        icon={AddressBookIcon}
        trailing={
          <Switch
            value={status?.enabled ?? false}
            onValueChange={(on) => void toggleSync(on)}
            label={t.contacts.syncTitle}
            disabled={busy}
          />
        }
      />
      <ListRow title={summary} icon={ArrowsClockwiseIcon} />
      <View style={styles.actions}>
        <Button
          label={t.contacts.syncNow}
          onPress={() => void syncAgain()}
          busy={busy || syncing}
        />
        {status?.lastError ? (
          <Button
            tone="secondary"
            label={t.contacts.signInAgain}
            onPress={() => void signInAgain()}
          />
        ) : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center', gap: 12 },
  body: { flex: 1, padding: 24 },
  title: { fontSize: 20, fontWeight: '600', textAlign: 'center' },
  description: { fontSize: 14, textAlign: 'center' },
  footer: { padding: 24 },
  list: { padding: 16, gap: 12 },
  actions: { gap: 8, marginTop: 4 },
});
