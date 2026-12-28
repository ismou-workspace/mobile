import {
  askUnrestricted,
  checkNow,
  getStatus,
  type NotificationsStatus,
  openSystemSettings,
  setEnabled,
  setLive,
} from '@ismou-workspace/mobile-notifications';
import { Button, Notice, Row, RowGroup, SettingRow, Text } from '@ismou-workspace/mobile-ui';
import { useLocale } from '@ismou-workspace/translations/react';
import { BellIcon, LightningIcon, SlidersIcon } from 'phosphor-react-native';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, StyleSheet, View } from 'react-native';
import { useMessages } from './translations';

/** When a look was taken: the hour today, the day and the hour before. */
function whenOf(at: number, locale: string): string {
  const date = new Date(at);
  const today = date.toDateString() === new Date().toDateString();
  return new Intl.DateTimeFormat(locale, {
    ...(today ? {} : { day: 'numeric', month: 'short' }),
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

/** The phone's notifications: the two switches, what is in their way, and the last look. */
export function NotificationsSection({ server }: { server: string }) {
  const t = useMessages();
  const words = t.notifications;
  const locale = useLocale();
  const [status, setStatus] = useState<NotificationsStatus>();
  const [checking, setChecking] = useState(false);

  const read = useCallback(() => void getStatus().then(setStatus), []);
  // Back from Android's settings, or later: read again.
  useEffect(() => {
    read();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') read();
    });
    return () => subscription.remove();
  }, [read]);

  if (!status) return null;
  const change = (action: Promise<void>) => void action.finally(read);
  const blocked = status.permission === 'denied';

  return (
    <RowGroup title={words.group}>
      {status.enabled && blocked ? (
        <Notice
          tone="coral"
          title={words.blocked.title}
          text={words.blocked.text}
          action={{ label: words.blocked.action, onPress: () => void openSystemSettings() }}
        />
      ) : null}
      {status.live && !status.unrestricted ? (
        <Notice
          tone="butter"
          title={words.limited.title}
          text={words.limited.text}
          action={{ label: words.limited.action, onPress: () => void askUnrestricted() }}
        />
      ) : null}
      <SettingRow
        icon={BellIcon}
        title={words.title}
        detail={words.detail}
        value={status.enabled}
        onChange={(on) => change(setEnabled(on))}
      />
      {status.enabled ? (
        <>
          <Text variant="small" style={styles.note}>
            {words.delay}
          </Text>
          <SettingRow
            icon={LightningIcon}
            title={words.live}
            detail={words.liveDetail}
            value={status.live}
            onChange={(on) => change(setLive(on))}
          />
          <Row
            title={
              status.lastCheckAt ? words.lastCheck(whenOf(status.lastCheckAt, locale)) : words.never
            }
            detail={status.lastError === 'unreachable' ? words.failed : undefined}
            end={
              <View style={styles.check}>
                <Button
                  label={words.checkNow}
                  variant="mist"
                  size="small"
                  busy={checking}
                  onPress={() => {
                    setChecking(true);
                    change(checkNow().finally(() => setChecking(false)));
                  }}
                />
              </View>
            }
          />
        </>
      ) : null}
      <SettingRow
        icon={SlidersIcon}
        title={words.what}
        chevron
        onPress={() => void Linking.openURL(`${server.replace(/\/+$/, '')}/settings`)}
      />
    </RowGroup>
  );
}

const styles = StyleSheet.create({
  note: { paddingHorizontal: 8, paddingBottom: 8 },
  check: { paddingRight: 4 },
});
