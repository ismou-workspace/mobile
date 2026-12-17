import { AppIcon, Banner, Button, Field, SecureField } from '@ismou-workspace/mobile-ui';
import { KeyboardStatusScreen } from '@ismou-workspace/mobile-ui/keyboard';
import { useEffect, useRef, useState } from 'react';
import { PASS_BRAND } from '../brand';
import { MIN_MASTER_PASSWORD, masterPasswordProblem } from '../domain/password-rules';
import { isStrongEnough } from '../domain/strength';
import { useMessages } from '../translations';
import { type BiometricStatus, vault, vaultErrorCode } from '../vault/bridge';

/**
 * The lock: the master password, or the recovery key with a new master password. Shown over the
 * app while the vault is locked, the picker included.
 */
export function UnlockScreen({
  onUnlocked,
  onCancel,
}: {
  onUnlocked: () => void;
  /** Given when the lock opens over a list it can leave (the items the index shows): the way back to it. */
  onCancel?: () => void;
}) {
  const t = useMessages();
  const [recovery, setRecovery] = useState(false);
  const [password, setPassword] = useState('');
  const [recoveryKey, setRecoveryKey] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [again, setAgain] = useState('');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [biometric, setBiometric] = useState<BiometricStatus | null>(null);
  // The biometric prompt opens by itself once per lock (this screen is shown again at each lock).
  const prompted = useRef(false);
  const mark = <AppIcon brand={PASS_BRAND} size={72} label={t.app.name} />;

  /** What a failed call says, by its code: a wrong password is said, anything else generically. */
  const explain = (error: unknown) => {
    switch (vaultErrorCode(error)) {
      case 'WRONG_PASSWORD':
        return recovery ? t.unlock.wrongRecoveryKey : t.unlock.wrongPassword;
      case 'NOT_SET_UP':
        return t.unlock.notSetUp;
      case 'OFFLINE':
        return t.unlock.offline;
      case 'BIOMETRIC_CHANGED':
        return t.unlock.biometricChanged;
      case 'BIOMETRIC_LOCKED_OUT':
        return t.unlock.biometricLockedOut;
      case 'BIOMETRIC_FAILED':
      case 'BIOMETRIC_UNAVAILABLE':
        return t.unlock.biometricFailed;
      default:
        return t.unlock.failed;
    }
  };

  const run = async (action: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setFailure(null);
    try {
      await action();
      onUnlocked();
    } catch (error) {
      const code = vaultErrorCode(error);
      // Cancelling the biometric prompt is an answer: the master password is then the way in, unsaid.
      if (code === 'BIOMETRIC_CANCELLED') return;
      if (code === 'BIOMETRIC_CHANGED') {
        void vault
          .biometricStatus()
          .then(setBiometric)
          .catch(() => undefined);
      }
      setFailure(explain(error));
    } finally {
      setBusy(false);
    }
  };

  const unlock = () => run(() => vault.unlock(password));

  const unlockWithBiometrics = () =>
    run(() =>
      vault.unlockWithBiometrics({
        title: t.unlock.biometricTitle,
        subtitle: t.unlock.biometricSubtitle,
        cancel: t.unlock.biometricCancel,
      }),
    );

  useEffect(() => {
    vault
      .biometricStatus()
      .then(setBiometric)
      .catch(() => setBiometric(null));
  }, []);

  useEffect(() => {
    if (!biometric?.enabled || prompted.current) return;
    prompted.current = true;
    void unlockWithBiometrics();
    // Once per lock: the prompt is opened by the first status that enables it.
  }, [biometric]);

  const unlockWithKey = async () => {
    const problem = masterPasswordProblem(newPassword, again);
    if (problem === 'short') return setFailure(t.setup.tooShort(MIN_MASTER_PASSWORD));
    if (problem === 'mismatch') return setFailure(t.setup.mismatch);
    if (!(await isStrongEnough(newPassword))) return setFailure(t.setup.tooWeak);
    return run(() => vault.unlockWithRecoveryKey(recoveryKey.trim(), newPassword));
  };

  if (recovery) {
    return (
      <KeyboardStatusScreen
        mark={mark}
        title={t.unlock.recoveryTitle}
        description={t.unlock.recoveryDescription}
      >
        <Field
          label={t.unlock.recoveryKey}
          value={recoveryKey}
          onChangeText={setRecoveryKey}
          autoCapitalize="characters"
          autoCorrect={false}
        />
        <SecureField
          label={t.unlock.newPassword}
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
        {failure ? <Banner tone="danger" message={failure} /> : null}
        <Button label={t.unlock.recoverySubmit} onPress={() => void unlockWithKey()} busy={busy} />
        <Button
          label={t.unlock.back}
          tone="secondary"
          onPress={() => {
            setRecovery(false);
            setFailure(null);
          }}
        />
      </KeyboardStatusScreen>
    );
  }

  const biometricOn = biometric?.enabled === true;

  return (
    <KeyboardStatusScreen mark={mark} title={t.unlock.title} description={t.unlock.description}>
      {biometricOn ? (
        <Button
          label={t.unlock.biometric}
          onPress={() => void unlockWithBiometrics()}
          busy={busy}
        />
      ) : null}
      <SecureField
        label={t.unlock.password}
        value={password}
        onChangeText={setPassword}
        autoCapitalize="none"
        autoCorrect={false}
        showLabel={t.unlock.show}
        hideLabel={t.unlock.hide}
      />
      {failure ? <Banner tone="danger" message={failure} /> : null}
      <Button
        label={t.unlock.submit}
        tone={biometricOn ? 'secondary' : 'primary'}
        onPress={() => void unlock()}
        busy={busy}
      />
      <Button
        label={t.unlock.forgot}
        tone="secondary"
        onPress={() => {
          setRecovery(true);
          setFailure(null);
        }}
      />
      {onCancel ? <Button label={t.unlock.notNow} tone="secondary" onPress={onCancel} /> : null}
    </KeyboardStatusScreen>
  );
}
