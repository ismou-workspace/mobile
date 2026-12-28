import { Field, PageState, Text } from '@ismou-workspace/mobile-ui';
import { useState } from 'react';
import { missingFromKey, RECOVERY_KEY_LENGTH } from '../domain/new-password';
import { useMessages } from '../translations';
import { vault, vaultErrorCode } from '../vault/bridge';
import { NewPasswordFields, useNewPassword } from './new-password';
import { PassMark } from './pass-mark';

/** The master password is forgotten: the recovery key opens the vault, and a new password is chosen. */
export function RecoverScreen({
  onUnlocked,
  onBack,
}: {
  onUnlocked: () => void;
  onBack: () => void;
}) {
  const t = useMessages();
  const password = useNewPassword();
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [keyError, setKeyError] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  const recover = async () => {
    const missing = missingFromKey(key);
    if (missing > 0) {
      setKeyError(missing === RECOVERY_KEY_LENGTH ? t.recover.empty : t.recover.missing(missing));
      return;
    }
    setKeyError(null);
    if (!(await password.check())) return;
    setBusy(true);
    setFailed(false);
    try {
      await vault.unlockWithRecoveryKey(key.trim(), password.password);
      // The web reminds to make a new key, until one is made.
      const settings = await vault.getSettings();
      await vault
        .saveSettings({ ...settings, recoveryKeyUsedAt: new Date().toISOString() })
        .catch(() => undefined);
      onUnlocked();
    } catch (error) {
      if (vaultErrorCode(error) === 'WRONG_PASSWORD') setKeyError(t.recover.wrong);
      else setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <PageState
      mark={<PassMark />}
      title={t.recover.title}
      text={t.recover.text}
      action={{ label: t.recover.submit, onPress: () => void recover(), busy }}
      secondary={{ label: t.recover.back, onPress: onBack }}
    >
      <Field
        label={t.recover.key}
        value={key}
        onChangeText={setKey}
        autoCapitalize="characters"
        autoCorrect={false}
        multiline
        error={keyError ?? undefined}
      />
      <NewPasswordFields
        value={password}
        label={t.changePassword.password}
        confirmLabel={t.changePassword.confirm}
      />
      {failed ? <Text accessibilityLiveRegion="polite">{t.recover.failed}</Text> : null}
    </PageState>
  );
}
