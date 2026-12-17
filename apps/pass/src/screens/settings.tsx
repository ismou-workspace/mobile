import { useNativePlatform } from '@ismou-workspace/mobile-platform';
import {
  AppIcon,
  Banner,
  Button,
  ChoiceSheet,
  CopyRow,
  confirm,
  Field,
  FormSection,
  ListRow,
  notify,
  SecureField,
  StatusScreen,
  Switch,
  Text,
  useColors,
} from '@ismou-workspace/mobile-ui';
import Constants from 'expo-constants';
import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { PASS_BRAND } from '../brand';
import { copyText } from '../clipboard';
import { AUTO_LOCK_CHOICES } from '../domain/auto-lock';
import { MIN_MASTER_PASSWORD, masterPasswordProblem } from '../domain/password-rules';
import { hostOf, NEVER_SAVE_MAX, patchSettings } from '../domain/settings';
import { isStrongEnough } from '../domain/strength';
import { useMessages } from '../translations';
import { enableBiometrics } from '../vault/biometric';
import { type AutofillStatus, type BiometricStatus, vault, vaultErrorCode } from '../vault/bridge';
import { useVaultSettings } from '../vault/use-vault';
import { useVault } from '../vault/vault-gate';

/**
 * The settings: the unlock (biometrics, the suggestions without unlocking, the auto-lock, locking now),
 * the autofill (Pass's status, the sign-up email, the sites' icons, the sites never offered a save), the
 * security (the master password, a new recovery key), the Ismou account the vault is open for, and the version.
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
  const [biometricUnreadable, setBiometricUnreadable] = useState(false);
  const [suggestions, setSuggestions] = useState<boolean | null>(null);
  const [autofill, setAutofill] = useState<AutofillStatus | null>(null);
  const [changing, setChanging] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [again, setAgain] = useState('');
  const [signUpEmail, setSignUpEmail] = useState<string | null>(null);
  const [newSite, setNewSite] = useState('');

  const unlocked = status?.state === 'unlocked';

  const reloadBiometric = () => {
    vault
      .biometricStatus()
      .then((status) => {
        setBiometric(status);
        setBiometricUnreadable(false);
      })
      .catch(() => setBiometricUnreadable(true));
  };

  const reloadSuggestions = () => {
    vault
      .suggestionsEnabled()
      .then(setSuggestions)
      .catch(() => setSuggestions(null));
  };

  useEffect(() => {
    reloadBiometric();
    vault
      .autofillStatus()
      .then(setAutofill)
      .catch(() => setAutofill(null));
  }, []);

  useEffect(() => {
    if (unlocked) reloadSuggestions();
  }, [unlocked]);

  // On: one biometric check seals the key here. Off: the sealed key is deleted; the master password stays.
  const toggleBiometric = (on: boolean) => {
    // Never a dead switch: when it cannot be turned on, say why (or that the phone could not be asked).
    if (on && biometric === null) {
      notify(t.settings.biometricUnreadable);
      reloadBiometric();
      return;
    }
    if (on && biometric && !biometric.available) {
      notify(t.settings.biometricReason[biometric.reason]);
      return;
    }
    if (on) {
      enableBiometrics({
        title: t.settings.biometricEnableTitle,
        subtitle: t.settings.biometricEnableSubtitle,
        cancel: t.settings.cancel,
      })
        .then(() => {
          reloadBiometric();
          reloadSuggestions();
        })
        .catch((error: unknown) => {
          // A cancelled check is not an error: the switch simply stays off.
          if (vaultErrorCode(error) !== 'BIOMETRIC_CANCELLED') notify(t.settings.biometricFailed);
          reloadBiometric();
        });
    } else {
      vault
        .disableBiometricUnlock()
        .then(() => {
          reloadBiometric();
          // The suggestions without unlocking need biometric unlock: they go with it.
          return vault.setSuggestionsEnabled(false);
        })
        .then(reloadSuggestions)
        .catch(() => notify(t.item.actionFailed));
    }
  };

  const toggleSuggestions = (on: boolean) => {
    if (on && !biometric?.enabled) {
      notify(t.settings.suggestionsNeedBiometric);
      return;
    }
    vault
      .setSuggestionsEnabled(on)
      .then(reloadSuggestions)
      .catch((error: unknown) =>
        notify(
          vaultErrorCode(error) === 'BIOMETRIC_UNAVAILABLE'
            ? t.settings.suggestionsNeedBiometric
            : t.settings.saveFailed,
        ),
      );
  };

  const minutesLabel = (minutes: number) =>
    minutes >= 60 && minutes % 60 === 0
      ? t.settings.hours(minutes / 60)
      : t.settings.minutes(minutes);

  const save = (next: Parameters<typeof patchSettings>[1]) => {
    if (raw === null) return;
    vault
      .saveSettings(patchSettings(raw, next))
      .then(() => reload())
      .catch(() => notify(t.settings.saveFailed));
  };

  const saveAutoLock = (minutes: number) => {
    setChoosing(false);
    if (settings === null) return;
    save({ ...settings, autoLockMinutes: minutes });
  };

  const toggleSiteIcons = (on: boolean) => {
    if (settings === null) return;
    save({ ...settings, siteIcons: on });
  };

  const saveSignUpEmail = () => {
    if (settings === null || signUpEmail === null) return;
    save({ ...settings, signUpEmail: signUpEmail.trim() });
    setSignUpEmail(null);
  };

  const addNeverSave = () => {
    const host = hostOf(newSite);
    if (settings === null || host === '') {
      notify(t.settings.siteInvalid);
      return;
    }
    if (settings.neverSave.length >= NEVER_SAVE_MAX) return notify(t.settings.neverSaveFull);
    if (!settings.neverSave.includes(host)) {
      save({ ...settings, neverSave: [...settings.neverSave, host] });
    }
    setNewSite('');
  };

  const removeNeverSave = (host: string) => {
    if (settings === null) return;
    confirm({
      title: t.settings.removeSiteTitle(host),
      message: t.settings.removeSiteMessage,
      confirmLabel: t.settings.removeSite,
      cancelLabel: t.settings.cancel,
      onConfirm: () =>
        save({ ...settings, neverSave: settings.neverSave.filter((site) => site !== host) }),
    });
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

  // The master password changes; the vault key stays, so the recovery key and biometric unlock keep working.
  const changePassword = async () => {
    const problem = masterPasswordProblem(newPassword, again);
    if (problem === 'short') return notify(t.setup.tooShort(MIN_MASTER_PASSWORD));
    if (problem === 'mismatch') return notify(t.setup.mismatch);
    if (!(await isStrongEnough(newPassword))) return notify(t.setup.tooWeak);
    vault
      .changePassword(newPassword)
      .then(() => {
        setChanging(false);
        setNewPassword('');
        setAgain('');
        notify(t.settings.passwordChanged);
      })
      .catch((error: unknown) =>
        notify(vaultErrorCode(error) === 'OFFLINE' ? t.unlock.offline : t.settings.passwordFailed),
      );
  };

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

  const loaded = settings !== null;

  return (
    <KeyboardAwareScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.page}
      keyboardShouldPersistTaps="handled"
      bottomOffset={24}
    >
      <Stack.Screen options={{ title: t.settings.title }} />

      <FormSection
        title={t.settings.unlock}
        footer={
          biometric === null
            ? biometricUnreadable
              ? t.settings.biometricUnreadable
              : undefined
            : biometric.available
              ? t.settings.biometricDescription
              : t.settings.biometricReason[biometric.reason]
        }
      >
        <ListRow
          title={t.settings.biometric}
          trailing={
            <Switch
              value={biometric?.enabled ?? false}
              onValueChange={toggleBiometric}
              label={t.settings.biometric}
            />
          }
        />
        <ListRow
          title={t.settings.suggestions}
          description={t.settings.suggestionsDescription}
          trailing={
            <Switch
              value={suggestions ?? false}
              disabled={suggestions === null}
              onValueChange={toggleSuggestions}
              label={t.settings.suggestions}
            />
          }
        />
        <ListRow
          title={t.settings.autoLock}
          description={settings ? minutesLabel(settings.autoLockMinutes) : '…'}
          chevron
          onPress={() => loaded && setChoosing(true)}
        />
        <ListRow title={t.settings.lockNow} onPress={lockNow} />
      </FormSection>

      <FormSection title={t.settings.autofill} footer={t.settings.autofillDescription}>
        <ListRow
          title={t.settings.autofillService}
          description={
            autofill === null
              ? '…'
              : autofill.autofill
                ? t.settings.autofillActive
                : t.settings.autofillInactive
          }
        />
        {signUpEmail === null ? (
          <ListRow
            title={t.settings.signUpEmail}
            description={settings ? settings.signUpEmail || t.settings.signUpEmailAccount : '…'}
            chevron
            onPress={() => settings && setSignUpEmail(settings.signUpEmail)}
          />
        ) : (
          <>
            <Field
              label={t.settings.signUpEmail}
              value={signUpEmail}
              onChangeText={setSignUpEmail}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
            />
            <Button label={t.settings.save} onPress={saveSignUpEmail} />
          </>
        )}
      </FormSection>

      <FormSection title={t.settings.display}>
        <ListRow
          title={t.settings.siteIcons}
          description={t.settings.siteIconsDescription}
          trailing={
            <Switch
              value={settings?.siteIcons ?? true}
              disabled={!loaded}
              onValueChange={toggleSiteIcons}
              label={t.settings.siteIcons}
            />
          }
        />
      </FormSection>

      {settings !== null ? (
        <FormSection title={t.settings.neverSave} footer={t.settings.neverSaveDescription}>
          {settings.neverSave.length === 0 ? (
            <ListRow title={t.settings.neverSaveEmpty} />
          ) : (
            settings.neverSave.map((site) => (
              <ListRow key={site} title={site} chevron onPress={() => removeNeverSave(site)} />
            ))
          )}
          <Field
            label={t.settings.neverSaveAdd}
            value={newSite}
            onChangeText={setNewSite}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
          />
          <Button label={t.settings.neverSaveAction} tone="secondary" onPress={addNeverSave} />
        </FormSection>
      ) : null}

      <FormSection title={t.settings.security} footer={t.settings.securityDescription}>
        {changing ? (
          <>
            <SecureField
              label={t.settings.newPassword}
              hint={t.setup.tooShort(MIN_MASTER_PASSWORD)}
              value={newPassword}
              onChangeText={setNewPassword}
              autoCapitalize="none"
              autoCorrect={false}
              showLabel={t.unlock.show}
              hideLabel={t.unlock.hide}
            />
            <SecureField
              label={t.setup.confirm}
              value={again}
              onChangeText={setAgain}
              autoCapitalize="none"
              autoCorrect={false}
              showLabel={t.unlock.show}
              hideLabel={t.unlock.hide}
            />
            <Button label={t.settings.save} onPress={changePassword} />
            <Button
              label={t.settings.cancel}
              tone="secondary"
              onPress={() => {
                setChanging(false);
                setNewPassword('');
                setAgain('');
              }}
            />
          </>
        ) : (
          <ListRow title={t.settings.changePassword} chevron onPress={() => setChanging(true)} />
        )}
        <ListRow title={t.settings.recoveryRow} onPress={askRegenerate} />
      </FormSection>

      <FormSection title={t.settings.account}>
        <ListRow
          title={account.displayName || account.name}
          description={t.settings.signedInAs(account.name)}
        />
      </FormSection>

      <FormSection title={t.settings.about} footer={t.settings.aboutWeb}>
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
    </KeyboardAwareScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, gap: 20 },
});
