import {
  enableSync,
  getSyncStatus,
  type SyncAuthority,
  type SyncStatus,
  syncNow,
} from '@ismou-workspace/mobile-native-core';
import { useCallback, useEffect, useState } from 'react';
import {
  AppState,
  Linking,
  type Permission,
  PermissionsAndroid,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useAccount, useIsmouApp } from '../app/context';
import { Button } from '../components/button';
import { Alert, Spinner } from '../components/feedback';
import { AccountAvatar, AppMark } from '../components/marks';
import { Text } from '../components/text';
import { formatRelative, messages } from '../i18n';
import {
  ArrowSquareOut,
  ArrowsClockwise,
  CheckCircle,
  type Icon,
  Info,
  ShieldCheck,
  WarningCircle,
} from '../icons';
import { Panel, useEndInset } from '../layout/canvas';
import { SettingsGroup, SettingsRow } from '../layout/rows';
import { Screen } from '../layout/screen';
import { showToast } from '../overlays/toast';
import { gutter, radius, type Shades, space, useTheme } from '../theme/theme';

export type BridgeScreenProps = {
  /** What the app does, in a line ("Your Ismou calendars, in your phone's calendar"). */
  headline: string;
  /** Where its entries show, and how changes go back. */
  description: string;
  authority: SyncAuthority;
  /** The Android permissions its sync adapter needs. */
  permissions: Permission[];
  /** Why it needs them. */
  permissionsReason: string;
  /** "12 events", from the last sync's count. */
  countLabel: (count: number) => string;
  /** The phone's own app showing the entries. */
  openApp?: { label: string; description?: string; url: string };
  /** Anything to tell once it syncs. */
  footnote?: string;
  onOpenAccount: () => void;
};

/**
 * The screen of an app bridging Ismou to Android (Calendar, Contacts): what it does, the access its
 * sync needs, how the sync goes, and the phone's own app, which shows the rest.
 */
export function BridgeScreen(props: BridgeScreenProps) {
  const { app, name } = useIsmouApp();
  const account = useAccount();
  const endInset = useEndInset();
  const { ink } = useTheme();

  const open = async () => {
    if (!props.openApp) return;
    try {
      await Linking.openURL(props.openApp.url);
    } catch {
      showToast(messages.bridge.noApp, 'danger');
    }
  };

  return (
    <Screen
      title={name}
      actions={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={messages.account.title}
          hitSlop={8}
          onPress={props.onOpenAccount}
          style={({ pressed }) => [styles.avatar, pressed && { backgroundColor: ink.accent }]}
        >
          <AccountAvatar account={account} size={32} />
        </Pressable>
      }
    >
      <Panel>
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: endInset }]}>
          <View style={styles.hero}>
            <AppMark app={app} size={56} />
            <View style={styles.heroText}>
              <Text variant="title">{props.headline}</Text>
              <Text variant="body" tone="muted">
                {props.description}
              </Text>
            </View>
          </View>
          <SyncCard {...props} />
          {props.openApp ? (
            <SettingsGroup label={messages.bridge.onThisPhone}>
              <SettingsRow
                icon={ArrowSquareOut}
                title={props.openApp.label}
                description={props.openApp.description}
                onPress={() => void open()}
              />
            </SettingsGroup>
          ) : null}
          {props.footnote ? (
            <Alert icon={Info} title={messages.bridge.goodToKnow} description={props.footnote} />
          ) : null}
        </ScrollView>
      </Panel>
    </Screen>
  );
}

const NOTIFICATIONS = PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS;

/** The access the sync needs, then how it goes: up to date, under way, or failed. */
function SyncCard({ authority, permissions, permissionsReason, countLabel }: BridgeScreenProps) {
  const theme = useTheme();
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
    // Android before 13 has no notifications permission: it answers without asking.
    const results = await PermissionsAndroid.requestMultiple([...permissions, NOTIFICATIONS]);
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

  if (granted === undefined) return <Spinner />;

  if (!granted) {
    return (
      <View style={[styles.card, { backgroundColor: theme.ink.muted }]}>
        <StatusIcon icon={ShieldCheck} shades={theme.tone('warning')} />
        <View style={styles.cardText}>
          <Text variant="subheading">{messages.bridge.accessTitle}</Text>
          <Text variant="small" tone="muted">
            {permissionsReason}
          </Text>
        </View>
        <Button label={messages.bridge.allow} block onPress={() => void allow()} />
      </View>
    );
  }

  const error = failure ?? status?.lastError ?? null;
  const syncing = status?.syncing === true;
  const [icon, shades, title] = syncing
    ? ([ArrowsClockwise, theme.primary, messages.bridge.syncing] as const)
    : error
      ? ([WarningCircle, theme.tone('danger'), messages.bridge.failedTitle] as const)
      : status?.lastSyncAt
        ? ([CheckCircle, theme.tone('success'), messages.bridge.upToDate] as const)
        : ([ArrowsClockwise, theme.primary, messages.bridge.neverSynced] as const);
  const details = [
    status?.lastSyncAt ? messages.bridge.lastSync(formatRelative(status.lastSyncAt)) : null,
    status?.count != null ? countLabel(status.count) : null,
  ].filter(Boolean);

  return (
    <View style={[styles.card, { backgroundColor: theme.ink.muted }]}>
      <StatusIcon icon={icon} shades={shades} spinning={syncing} filled={!syncing} />
      <View style={styles.cardText}>
        <Text variant="subheading">{title}</Text>
        {details.length > 0 ? (
          <Text variant="small" tone="muted">
            {details.join(' · ')}
          </Text>
        ) : null}
        {error && !syncing ? (
          <Text variant="small" tone="danger">
            {error}
          </Text>
        ) : null}
      </View>
      <Button
        label={messages.bridge.syncNow}
        icon={ArrowsClockwise}
        variant="secondary"
        loading={syncing}
        block
        onPress={sync}
      />
    </View>
  );
}

/** A state's icon on a soft disc of its tone; turning while something runs. */
function StatusIcon({
  icon: IconComponent,
  shades,
  spinning = false,
  filled = false,
}: {
  icon: Icon;
  shades: Shades;
  spinning?: boolean;
  filled?: boolean;
}) {
  const turn = useSharedValue(0);
  useEffect(() => {
    if (spinning) {
      turn.value = 0;
      turn.value = withRepeat(withTiming(360, { duration: 1200, easing: Easing.linear }), -1);
    } else {
      cancelAnimation(turn);
      turn.value = withTiming(0, { duration: 200 });
    }
  }, [spinning, turn]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }));
  return (
    <View style={[styles.statusIcon, { backgroundColor: shades.soft }]}>
      <Animated.View style={style}>
        <IconComponent size={28} color={shades.solid} weight={filled ? 'fill' : 'regular'} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: gutter, gap: space.lg },
  avatar: { padding: 6, borderRadius: radius.pill },
  hero: { gap: space.md, paddingTop: space.sm },
  heroText: { gap: space.sm },
  card: { borderRadius: radius.xl, padding: 20, gap: space.md, alignItems: 'flex-start' },
  cardText: { gap: space.xs, alignSelf: 'stretch' },
  statusIcon: {
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
