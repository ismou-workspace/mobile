import { useNativePlatform } from '@ismou-workspace/mobile-platform';
import {
  AppIcon,
  Banner,
  Button,
  ChoiceSheet,
  CopyRow,
  confirm,
  FormSection,
  ListRow,
  notify,
  StatusScreen,
  Switch,
  Text,
  useColors,
} from '@ismou-workspace/mobile-ui';
import Constants from 'expo-constants';
import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { PASS_BRAND } from '../brand';
import { copyText } from '../clipboard';
import { AUTO_LOCK_CHOICES } from '../domain/auto-lock';
import { patchSettings } from '../domain/settings';
import { useMessages } from '../translations';
import { type BiometricStatus, vault, vaultErrorCode } from '../vault/bridge';
import { useVaultSettings } from '../vault/use-vault';
import { useVault } from '../vault/vault-gate';

/**
 * The settings: the auto-lock (five minutes to four hours), locking now, a new recovery key (shown
 * once, as at set up), the Ismou account the vault is open for, and the version.
 */
export function SettingsScreen() {
  const colors = useColors();
  const t = useMessages();
  const { status } = useVault();
  const { account } = useNativePlatform();
  const { raw, settings, reload } = useVaultSettings(status?.state === 'unlocked');
  const [choosing, setChoosing] = useState(false);
  const [recoveryKey, setRecoveryKey] = useState<string | null>(null);
  const [biometric, setBiometric] = useState<BiometricStatus | null>(null);

  const reloadBiometric = () => {
    vault
      .biometricStatus()
      .then(setBiometric)
      .catch(() => setBiometric(null));
  };

  useEffect(reloadBiometric, []);

  // On: one biometric check seals the key here. Off: the sealed key is deleted; the master password stays.
  const toggleBiometric = (on: boolean) => {
    if (on) {
      vault
        .enableBiometricUnlock({
          title: t.settings.biometricEnableTitle,
          subtitle: t.settings.biometricEnableSubtitle,
          cancel: t.settings.cancel,
        })
        .then(reloadBiometric)
        .catch((error: unknown) => {
          // A cancelled check is not an error: the switch simply stays off.
          if (vaultErrorCode(error) !== 'BIOMETRIC_CANCELLED') notify(t.settings.biometricFailed);
          reloadBiometric();
        });
    } else {
      vault
        .disableBiometricUnlock()
        .then(reloadBiometric)
        .catch(() => notify(t.item.actionFailed));
    }
  };

  const minutesLabel = (minutes: number) =>
    minutes >= 60 && minutes % 60 === 0
      ? t.settings.hours(minutes / 60)
      : t.settings.minutes(minutes);

  const saveAutoLock = (minutes: number) => {
    setChoosing(false);
    if (raw === null || settings === null) return;
    vault
      .saveSettings(patchSettings(raw, { ...settings, autoLockMinutes: minutes }))
      .then(() => reload())
      .catch(() => notify(t.settings.saveFailed));
  };

  const lockNow = () => {
    vault.lock().catch(() => notify(t.item.actionFailed));
  };

  // The old recovery key stops working once the new one is made: asked first, shown once after.
  const regenerateRecoveryKey = () => {
    vault
      .regenerateRecoveryKey()
      .then((created) => setRecoveryKey(created.recoveryKey))
      .catch((error: unknown) =>
        notify(vaultErrorCode(error) === 'OFFLINE' ? t.unlock.offline : t.settings.recoveryFailed),
      );
  };

  const askRegenerate = () =>
    confirm({
      title: t.settings.recoveryConfirmTitle,
      message: t.settings.recoveryConfirmMessage,
      confirmLabel: t.settings.recoveryConfirm,
      cancelLabel: t.settings.cancel,
      onConfirm: regenerateRecoveryKey,
    });

  const version = Constants.expoConfig?.version ?? '';

  if (recoveryKey !== null) {
    return (
      <>
        <Stack.Screen options={{ title: t.settings.title }} />
        <StatusScreen
          mark={<AppIcon brand={PASS_BRAND} size={72} label={t.app.name} />}
          title={t.setup.recoveryTitle}
          description={t.setup.recoveryDescription}
        >
          <CopyRow
            label={t.setup.recoveryKey}
            value={recoveryKey}
            copyLabel={t.item.copy}
            onCopy={(value) => {
              copyText(value)
                .then(() => notify(t.item.copied))
                .catch(() => notify(t.item.actionFailed));
            }}
          />
          <Banner message={t.setup.recoveryWarning} />
          <Button label={t.setup.saved} onPress={() => setRecoveryKey(null)} />
        </StatusScreen>
      </>
    );
  }

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={styles.page}>
      <Stack.Screen options={{ title: t.settings.title }} />
      <FormSection title={t.settings.autoLock} footer={t.settings.autoLockDescription}>
        <ListRow
          title={t.settings.autoLock}
          description={settings ? minutesLabel(settings.autoLockMinutes) : undefined}
          chevron
          onPress={() => setChoosing(true)}
        />
      </FormSection>

      <FormSection title={t.settings.lockNow} footer={t.settings.lockNowDescription}>
        <ListRow title={t.settings.lockNow} onPress={lockNow} />
      </FormSection>

      {biometric !== null ? (
        <FormSection
          title={t.settings.biometric}
          footer={
            biometric.available
              ? t.settings.biometricDescription
              : t.settings.biometricReason[biometric.reason]
          }
        >
          <ListRow
            title={t.settings.biometric}
            trailing={
              <Switch
                value={biometric.enabled}
                disabled={!biometric.available}
                onValueChange={toggleBiometric}
                label={t.settings.biometric}
              />
            }
          />
        </FormSection>
      ) : null}

      <FormSection title={t.settings.recovery} footer={t.settings.recoveryDescription}>
        <ListRow title={t.settings.recoveryRow} onPress={askRegenerate} />
      </FormSection>

      <FormSection title={t.settings.account}>
        <ListRow
          title={account.displayName || account.name}
          description={t.settings.signedInAs(account.name)}
        />
      </FormSection>

      <FormSection title={t.settings.about}>
        <ListRow
          title={t.settings.version}
          trailing={<Text style={{ color: colors.muted }}>{version}</Text>}
        />
      </FormSection>

      <ChoiceSheet
        visible={choosing}
        title={t.settings.autoLock}
        message={t.settings.autoLockDescription}
        options={AUTO_LOCK_CHOICES.map((minutes) => ({
          label: minutesLabel(minutes),
          tone: settings?.autoLockMinutes === minutes ? 'primary' : 'secondary',
          onPress: () => saveAutoLock(minutes),
        }))}
        onClose={() => setChoosing(false)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, gap: 20 },
});
