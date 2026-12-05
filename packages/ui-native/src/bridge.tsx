import { useIsmouAccount } from '@ismou-workspace/mobile-account';
import {
  enableSync,
  getSyncStatus,
  type SyncAuthority,
  type SyncStatus,
  syncNow,
} from '@ismou-workspace/mobile-native-core';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  type Permission,
  PermissionsAndroid,
  ScrollView,
  StatusBar,
  StyleSheet,
  View,
} from 'react-native';
import { AccountCard, SignInForm } from './account';
import { Body, Button, Card, ErrorText, Stack, Title } from './controls';
import { formatDateTime, messages } from './i18n';
import { space, usePalette } from './theme';

export type BridgeScreenProps = {
  title: string;
  /** What the app does, and where its entries show. */
  description: string;
  authority: SyncAuthority;
  /** The Android permissions its sync adapter needs. */
  permissions: Permission[];
  /** Why it needs them. */
  permissionsReason: string;
  /** "12 events", from the last sync's count. */
  countLabel: (count: number) => string;
  /** Anything to tell once it syncs. */
  footnote?: string;
};

/**
 * The whole screen of an app that only bridges Ismou to Android (Calendar, Contacts): the
 * account, the access its sync needs, and how the sync goes. Android's own apps show the rest.
 */
export function BridgeScreen(props: BridgeScreenProps) {
  const palette = usePalette();
  const account = useIsmouAccount();
  return (
    <View style={[styles.page, { backgroundColor: palette.background }]}>
      <StatusBar barStyle={palette.background === '#ffffff' ? 'dark-content' : 'light-content'} />
      <ScrollView contentContainerStyle={styles.content}>
        {account === undefined ? (
          <ActivityIndicator />
        ) : account === null ? (
          <SignInForm />
        ) : (
          <Stack gap={space.xl}>
            <Stack>
              <Title>{props.title}</Title>
              <Body muted>{props.description}</Body>
            </Stack>
            <SyncCard {...props} />
            <AccountCard account={account} />
          </Stack>
        )}
      </ScrollView>
    </View>
  );
}

const NOTIFICATIONS = PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS;

function SyncCard({
  authority,
  permissions,
  permissionsReason,
  countLabel,
  footnote,
}: BridgeScreenProps) {
  // Android before 13 has no such permission: it answers without asking.
  const needed = [...permissions, NOTIFICATIONS];
  const [granted, setGranted] = useState<boolean>();
  const [status, setStatus] = useState<SyncStatus>();
  const [failure, setFailure] = useState<string>();

  const refresh = useCallback(async () => {
    const results = await Promise.all(permissions.map((it) => PermissionsAndroid.check(it)));
    const allowed = results.every(Boolean);
    setGranted(allowed);
    // Android syncs on its own once allowed: opening the app is never needed again.
    if (allowed) await enableSync(authority);
    setStatus(await getSyncStatus(authority));
  }, [authority, permissions]);

  const sync = useCallback(() => {
    setFailure(undefined);
    syncNow(authority)
      .then(refresh)
      .catch((error: Error) => setFailure(error.message));
  }, [authority, refresh]);

  const allow = async () => {
    const results = await PermissionsAndroid.requestMultiple(needed);
    if (permissions.every((it) => results[it] === PermissionsAndroid.RESULTS.GRANTED)) sync();
    else await refresh();
  };

  // Follows the sync: often while it runs, and whenever the app comes back.
  useEffect(() => {
    void refresh();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh();
    });
    const timer = setInterval(() => void refresh(), status?.syncing ? 1500 : 10_000);
    return () => {
      subscription.remove();
      clearInterval(timer);
    };
  }, [refresh, status?.syncing]);

  if (granted === undefined) return <ActivityIndicator />;

  if (!granted) {
    return (
      <Card>
        <Body>{messages.bridge.permissionsTitle}</Body>
        <Body muted>{permissionsReason}</Body>
        <Button title={messages.bridge.allow} onPress={() => void allow()} />
      </Card>
    );
  }

  return (
    <Card>
      <Body>
        {status?.syncing
          ? messages.bridge.syncing
          : status?.lastSyncAt
            ? messages.bridge.lastSync(formatDateTime(status.lastSyncAt))
            : messages.bridge.neverSynced}
      </Body>
      {status?.count != null ? <Body muted>{countLabel(status.count)}</Body> : null}
      {status?.lastError ? (
        <ErrorText>{messages.bridge.lastError(status.lastError)}</ErrorText>
      ) : null}
      {failure ? <ErrorText>{failure}</ErrorText> : null}
      <Button title={messages.bridge.syncNow} busy={status?.syncing} onPress={sync} />
      {footnote ? <Body muted>{footnote}</Body> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: { padding: space.xl, paddingTop: 64, flexGrow: 1 },
});
