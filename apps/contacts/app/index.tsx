import { getAppUrl } from '@ismou-workspace/mobile-account';
import { openPhoneContacts, openSyncSettings } from '@ismou-workspace/mobile-contacts-sync';
import { IsmouLauncher, useAccount } from '@ismou-workspace/mobile-platform';
import {
  AppPage,
  Avatar,
  accountAvatarUri,
  Button,
  Link,
  Notice,
  Press,
  Row,
  SettingRow,
  Text,
  useToast,
  Words,
} from '@ismou-workspace/mobile-ui';
import { useLocale } from '@ismou-workspace/translations/react';
import { useState } from 'react';
import { Linking, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { minutesUntil, noticeOf } from '../src/sync-view';
import { useMessages } from '../src/translations';
import { useContactsSync } from '../src/use-contacts-sync';

/** The one screen: the sync, how it went, and what to do when it didn't. */
export default function ContactsScreen() {
  const t = useMessages();
  const locale = useLocale();
  const account = useAccount();
  const toast = useToast();
  const [launcher, setLauncher] = useState(false);
  const failed = () => toast({ message: t.contacts.actionFailed });
  const sync = useContactsSync();
  const { status } = sync;

  const on = status?.enabled === true && sync.allowed;
  const notice = status && noticeOf(status, sync.allowed, sync.refused);
  const when = status?.lastSyncAt
    ? new Date(status.lastSyncAt).toLocaleString(locale, {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : null;

  const openWeb = () =>
    getAppUrl('contacts')
      .then((url) => Linking.openURL(url ?? account.server))
      .catch(failed);

  return (
    <AppPage
      words={<Words places={[{ id: 'contacts', label: t.contacts.title }]} current="contacts" />}
      account={
        <Press onPress={() => setLauncher(true)} accessibilityLabel={t.contacts.apps}>
          <Avatar
            name={account.displayName}
            uri={accountAvatarUri(account.server, account.accountId)}
            seed={account.accountId}
          />
        </Press>
      }
    >
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={false} onRefresh={sync.syncNow} />}
      >
        {notice === 'blocked' ? (
          <Notice
            tone="coral"
            title={t.contacts.blocked.title}
            text={t.contacts.blocked.text}
            action={{
              label: t.contacts.blocked.action,
              onPress: () => void Linking.openSettings(),
            }}
          />
        ) : notice === 'failed' ? (
          <Notice
            tone="coral"
            title={t.contacts.failed.title}
            text={t.contacts.failed.text(minutesUntil(status?.nextAttemptAt ?? null, Date.now()))}
            action={{ label: t.contacts.failed.action, onPress: sync.syncNow }}
          />
        ) : notice === 'autoSync' ? (
          <Notice
            title={t.contacts.autoSync.title}
            text={t.contacts.autoSync.text}
            action={{
              label: t.contacts.autoSync.action,
              onPress: () => void openSyncSettings().catch(failed),
            }}
          />
        ) : notice === 'offline' ? (
          <Notice text={t.contacts.offline} />
        ) : null}

        <SettingRow
          title={t.contacts.sync}
          detail={t.contacts.syncDetail}
          value={on}
          onChange={sync.toggle}
          disabled={status === null || sync.busy}
        />
        {on ? (
          <>
            <Text variant="small" style={styles.text}>
              {t.contacts.bothWays}
            </Text>
            <Row
              title={
                status.syncing ? t.contacts.syncing : when ? t.contacts.lastSync : t.contacts.never
              }
              detail={
                !status.syncing && when
                  ? t.contacts.lastSyncDetail(when, status.count ?? 0)
                  : undefined
              }
              end={
                <View style={styles.end}>
                  <Button
                    label={t.contacts.syncNow}
                    variant="mist"
                    size="small"
                    busy={status.syncing}
                    onPress={sync.syncNow}
                  />
                </View>
              }
            />
          </>
        ) : null}

        <View style={styles.links}>
          <Link
            label={t.contacts.openPhone}
            onPress={() => void openPhoneContacts().catch(failed)}
          />
          <Link label={t.contacts.openWeb} onPress={() => void openWeb()} />
        </View>
      </ScrollView>
      <IsmouLauncher visible={launcher} onClose={() => setLauncher(false)} />
    </AppPage>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 8, paddingBottom: 24 },
  text: { paddingHorizontal: 16, paddingVertical: 8 },
  end: { paddingRight: 4 },
  links: { paddingHorizontal: 16, paddingTop: 16 },
});
