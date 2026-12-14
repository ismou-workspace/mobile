import { openIsmou } from '@ismou-workspace/mobile-account';
import {
  disableSync,
  enableSync,
  getSyncStatus,
  SYNC_AUTHORITIES,
  type SyncStatus,
  syncNow,
} from '@ismou-workspace/mobile-native-core';
import { useAccount } from '@ismou-workspace/mobile-platform';
import {
  AccountAvatar,
  Banner,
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
import {
  AppState,
  Linking,
  PermissionsAndroid,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useMessages } from '../src/translations';

/** Android's contacts: the authority its sync adapter answers for. */
const AUTHORITY = SYNC_AUTHORITIES.contacts;

/** What the sync reads and writes in the phone's contacts. */
const CONTACT_PERMISSIONS = [
  PermissionsAndroid.PERMISSIONS.READ_CONTACTS,
  PermissionsAndroid.PERMISSIONS.WRITE_CONTACTS,
];

/** Whether the contacts permissions are granted, without asking. */
async function hasContactPermissions(): Promise<boolean> {
  const held = await Promise.all(CONTACT_PERMISSIONS.map((p) => PermissionsAndroid.check(p)));
  return held.every(Boolean);
}

/** Asks for the contacts permissions; true when they are granted. */
async function ensureContactPermissions(): Promise<boolean> {
  const granted = await PermissionsAndroid.requestMultiple(CONTACT_PERMISSIONS);
  return CONTACT_PERMISSIONS.every(
    (permission) => granted[permission] === PermissionsAndroid.RESULTS.GRANTED,
  );
}

/** The one screen: the account, the sync and how it went, with what to do when it didn't. */
export default function ContactsScreen() {
  const colors = useColors();
  const t = useMessages();
  const account = useAccount();
  const [status, setStatus] = useState<SyncStatus | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [allowed, setAllowed] = useState(true);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    try {
      setStatus(await getSyncStatus(AUTHORITY));
      setAllowed(await hasContactPermissions());
      setLoadFailed(false);
    } catch {
      setLoadFailed(true);
    }
  }, []);

  useEffect(() => {
    void refresh();
    // Back from the settings or from the Ismou app: what was changed there shows.
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh();
    });
    return () => subscription.remove();
  }, [refresh]);

  // Follows a sync while it runs.
  const syncing = status?.syncing ?? false;
  useEffect(() => {
    if (!syncing) return;
    const timer = setInterval(() => void refresh(), 2000);
    return () => clearInterval(timer);
  }, [syncing, refresh]);

  /** Runs an action, one at a time; a failure is said. */
  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    try {
      await action();
    } catch {
      notify(t.contacts.actionFailed);
    } finally {
      setBusy(false);
      await refresh();
    }
  };

  /** Asks for the permissions; false (and says why) when the person refuses. */
  const permitted = async () => {
    const granted = await ensureContactPermissions();
    setAllowed(granted);
    return granted;
  };

  const toggleSync = (on: boolean) =>
    run(async () => {
      if (!on) return disableSync(AUTHORITY);
      if (!(await permitted())) return;
      await enableSync(AUTHORITY);
      await syncNow(AUTHORITY);
    });

  const syncAgain = () =>
    run(async () => {
      if (!(await permitted())) return;
      await syncNow(AUTHORITY);
    });

  const manageAccount = () => {
    openIsmou().catch(() => notify(t.contacts.actionFailed));
  };

  const when = status?.lastSyncAt ? new Date(status.lastSyncAt).toLocaleString() : null;
  const summary = syncing
    ? t.contacts.syncing
    : [
        when ? t.contacts.lastSync(when) : t.contacts.neverSynced,
        status?.count != null ? t.contacts.count(status.count) : null,
      ]
        .filter(Boolean)
        .join(' · ');

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.list}
      refreshControl={
        <RefreshControl
          refreshing={false}
          onRefresh={() => void refresh()}
          colors={[colors.accent]}
        />
      }
    >
      <View style={styles.account}>
        <AccountAvatar coreUrl={account.server} accountId={account.accountId} size={44} />
        <View style={styles.identity}>
          <Text style={styles.name} numberOfLines={1}>
            {account.displayName}
          </Text>
          <Text style={[styles.email, { color: colors.muted }]} numberOfLines={1}>
            {account.name}
          </Text>
        </View>
      </View>

      {!allowed ? (
        <Banner
          tone="danger"
          title={t.contacts.permissionTitle}
          message={t.contacts.permissionDenied}
          action={{ label: t.contacts.openSettings, onPress: () => void Linking.openSettings() }}
        />
      ) : null}
      {status?.lastError ? (
        <Banner
          tone="danger"
          title={t.contacts.failedTitle}
          message={t.contacts.failed(status.lastError)}
          action={{ label: t.contacts.manageAccount, onPress: manageAccount }}
        />
      ) : null}
      {loadFailed ? <Banner message={t.contacts.loadFailed} /> : null}

      <SectionHeader label={t.contacts.syncTitle} />
      <ListRow
        title={t.contacts.syncTitle}
        description={t.contacts.syncDescription}
        icon={AddressBookIcon}
        trailing={
          <Switch
            value={status?.enabled ?? false}
            onValueChange={(on) => void toggleSync(on)}
            label={t.contacts.syncTitle}
            disabled={busy || status === null}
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
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  list: { padding: 16, gap: 12 },
  account: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4 },
  identity: { flex: 1 },
  name: { fontSize: 16, fontWeight: '600' },
  email: { fontSize: 13 },
  actions: { gap: 8, marginTop: 4 },
});
