import type { AutofillStatus, BiometricReason } from '@ismou-workspace/mobile-pass-vault';
import {
  Field,
  Link,
  PageHead,
  Select,
  SettingGroup,
  SettingRow,
  Settings,
  Text,
  useToast,
} from '@ismou-workspace/mobile-ui';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, Platform, StyleSheet, View } from 'react-native';
import { AUTO_LOCK_CHOICES } from '../domain/auto-lock';
import { useMessages } from '../translations';
import { enableBiometrics } from '../vault/biometric';
import { vault, vaultErrorCode } from '../vault/bridge';
import { useVaultData } from '../vault/data';
import { useWebUrl } from '../vault/use-web-url';
import { ChangePasswordSheet } from './change-password';
import { VaultFrame } from './frame';

interface Phone {
  autofill: AutofillStatus;
  biometric: { enabled: boolean; available: boolean; reason: BiometricReason };
  browse: boolean;
  away: number;
}

/** Android 14, where Pass can also answer passkeys and passwords through Android. */
const CREDENTIALS_API = 34;

/** What this phone does with Pass, and what the account suggests. */
export function SettingsScreen() {
  const t = useMessages();
  const s = t.settings;
  const router = useRouter();
  const toast = useToast();
  const web = useWebUrl();
  const { settings, saveSettings } = useVaultData();
  const [phone, setPhone] = useState<Phone | null>(null);
  const [changing, setChanging] = useState(false);
  const [email, setEmail] = useState<string | null>(null);

  const read = useCallback(async () => {
    const [autofill, biometric, browse, away] = await Promise.all([
      vault.autofillStatus(),
      vault.biometricStatus(),
      vault.suggestionsEnabled(),
      vault.awayMinutes(),
    ]);
    setPhone({ autofill, biometric, browse, away });
  }, []);

  useEffect(() => {
    void read().catch(() => undefined);
    // Back from Android's settings.
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') void read().catch(() => undefined);
    });
    return () => appState.remove();
  }, [read]);

  const act = (action: () => Promise<unknown>, failed = t.actions.failed) =>
    void action()
      .catch((error: unknown) => {
        if (vaultErrorCode(error) !== 'BIOMETRIC_CANCELLED') toast({ message: failed });
      })
      .finally(() => void read().catch(() => undefined));

  const keep = (change: Parameters<typeof saveSettings>[0]) => act(() => saveSettings(change));

  const biometric = phone?.biometric;
  // Off with its reason: an enrolment missing, or a face unlock too weak.
  const reason =
    biometric?.reason === 'NONE_ENROLLED'
      ? t.lock.none.text
      : biometric?.reason === 'WEAK_ONLY'
        ? t.lock.weak
        : biometric && !biometric.available
          ? s.unavailable
          : undefined;

  return (
    <VaultFrame head={<PageHead title={t.menu.settings} onBack={() => router.back()} />}>
      <Settings>
        <SettingGroup label={s.phone}>
          <SettingRow
            title={s.autofill}
            detail={phone?.autofill.autofill ? s.on : s.turnOn}
            chevron
            onPress={() => act(vault.openAutofillSettings)}
          />
          {Number(Platform.Version) >= CREDENTIALS_API ? (
            <SettingRow
              title={s.credentials}
              detail={phone?.autofill.credentials ? s.on : s.turnOn}
              chevron
              onPress={() => act(vault.openCredentialSettings)}
            />
          ) : null}
          <SettingRow
            title={s.fingerprint}
            detail={reason}
            value={biometric?.enabled ?? false}
            disabled={!biometric || (!biometric.enabled && reason !== undefined)}
            onChange={(on) =>
              act(
                () =>
                  on
                    ? enableBiometrics({ ...t.lock.prompt, cancel: t.offer.later })
                    : vault.disableBiometricUnlock(),
                t.offer.failed,
              )
            }
          />
          <SettingRow
            title={s.browse}
            detail={s.browseDetail}
            value={(phone?.browse ?? false) && (biometric?.enabled ?? false)}
            // The names are kept only beside the fingerprint unlock.
            disabled={!biometric?.enabled}
            onChange={(on) => act(() => vault.setSuggestionsEnabled(on))}
          />
          <Select
            label={s.autoLock}
            value={phone?.away}
            options={AUTO_LOCK_CHOICES.map((minutes) => ({
              value: minutes,
              label: s.after(minutes),
            }))}
            onChange={(minutes) => act(() => vault.lockWhenAway(minutes))}
          />
          <SettingRow title={t.changePassword.title} chevron onPress={() => setChanging(true)} />
        </SettingGroup>
        <SettingGroup label={s.suggestions}>
          <SettingRow
            title={s.icons}
            detail={s.iconsDetail}
            value={settings.siteIcons}
            onChange={(siteIcons) => keep((current) => ({ ...current, siteIcons }))}
          />
          <SettingRow
            title={s.neverSave}
            detail={s.neverSaveCount(settings.neverSave.length + settings.neverSaveApps.length)}
            chevron
            onPress={() => router.push('/settings/never-saved')}
          />
          <Field
            label={s.email}
            value={email ?? settings.signUpEmail}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            onEndEditing={() => {
              if (email === null) return;
              const signUpEmail = email.trim();
              if (signUpEmail !== settings.signUpEmail) {
                keep((current) => ({ ...current, signUpEmail }));
              }
            }}
          />
        </SettingGroup>
        <View style={styles.foot}>
          <Text style={styles.center}>{s.foot}</Text>
          <Link center label={s.openWeb} onPress={() => void Linking.openURL(web)} />
          <Text variant="small" style={styles.center}>
            {s.version(Constants.expoConfig?.version ?? '')}
          </Text>
        </View>
      </Settings>
      <ChangePasswordSheet visible={changing} onClose={() => setChanging(false)} />
    </VaultFrame>
  );
}

const styles = StyleSheet.create({
  foot: { padding: 16, gap: 8 },
  center: { textAlign: 'center' },
});
