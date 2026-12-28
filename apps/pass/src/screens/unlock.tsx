import type { BiometricReason } from '@ismou-workspace/mobile-pass-vault';
import { useAccount } from '@ismou-workspace/mobile-platform';
import { Link, PageState, PasswordField, Text } from '@ismou-workspace/mobile-ui';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useMessages } from '../translations';
import { vault, vaultErrorCode } from '../vault/bridge';
import { PassMark } from './pass-mark';
import { RecoverScreen } from './recover';
import { Unreachable } from './unreachable';

interface Biometric {
  enabled: boolean;
  available: boolean;
  reason: BiometricReason;
}

/** Why the fingerprint can't open the vault now, said above the master password. */
type Why = 'changed' | 'due' | 'tooMany' | 'none' | 'weak' | null;

/** The lock: the fingerprint where it can, else the master password; the recovery key when both are lost. */
export function UnlockScreen({
  onUnlocked,
  onBrowse,
  toSave = false,
}: {
  onUnlocked: () => void;
  onBrowse: () => void;
  /** A login Android asked to save waits for the unlock. */
  toSave?: boolean;
}) {
  const t = useMessages().lock;
  const account = useAccount();
  const [biometric, setBiometric] = useState<Biometric | null>(null);
  const [canBrowse, setCanBrowse] = useState(false);
  const [typing, setTyping] = useState(false);
  const [recovering, setRecovering] = useState(false);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [why, setWhy] = useState<Why>(null);
  const [offline, setOffline] = useState(false);
  const prompted = useRef(false);

  const readBiometric = useCallback(async () => {
    const status = await vault.biometricStatus().catch(() => null);
    setBiometric(status);
    if (status?.enabled) {
      if (status.reason === 'PASSWORD_DUE') setWhy('due');
      else if (status.reason === 'NONE_ENROLLED') setWhy('none');
      else if (status.reason === 'WEAK_ONLY') setWhy('weak');
    }
    setCanBrowse(await vault.suggestionsEnabled().catch(() => false));
  }, []);

  useEffect(() => {
    void readBiometric();
    // Coming back from Android's settings, a fingerprint may have been added.
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') void readBiometric();
    });
    return () => appState.remove();
  }, [readBiometric]);

  const usable = biometric?.enabled === true && biometric.reason === 'AVAILABLE';

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    setOffline(false);
    try {
      await action();
      onUnlocked();
    } catch (failure) {
      const code = vaultErrorCode(failure);
      if (code === 'BIOMETRIC_CANCELLED') setTyping(true);
      else if (code === 'BIOMETRIC_CHANGED') setWhy('changed');
      else if (code === 'BIOMETRIC_LOCKED_OUT') setWhy('tooMany');
      else if (code === 'PASSWORD_DUE') setWhy('due');
      else if (code === 'OFFLINE') setOffline(true);
      else setError(code === 'WRONG_PASSWORD' ? t.wrong : t.failed);
      if (code !== 'WRONG_PASSWORD') void readBiometric();
    } finally {
      setBusy(false);
    }
  };

  const touch = () =>
    run(() =>
      vault.unlockWithBiometrics({
        title: t.prompt.title,
        subtitle: t.prompt.subtitle,
        cancel: t.useMaster,
      }),
    );

  useEffect(() => {
    // The prompt opens by itself once per lock.
    if (!usable || prompted.current) return;
    prompted.current = true;
    void touch();
  }, [usable]);

  const submit = () => {
    if (!password) return setError(t.enter);
    void run(() => vault.unlock(password));
  };

  if (recovering) {
    return <RecoverScreen onUnlocked={onUnlocked} onBack={() => setRecovering(false)} />;
  }
  if (offline) return <Unreachable onRetry={() => setOffline(false)} />;

  const asksPassword = typing || !usable || why !== null;
  const said =
    why === 'changed'
      ? t.changed
      : why === 'due'
        ? t.due
        : why === 'tooMany'
          ? { title: t.title, text: t.tooMany }
          : null;

  return (
    <PageState
      mark={<PassMark />}
      title={toSave ? t.toSave : (said?.title ?? t.title)}
      text={said?.text ?? `${t.signedInAs(account.name)}\n\n${asksPassword ? '' : t.touch}`.trim()}
      action={
        asksPassword
          ? { label: t.unlock, onPress: submit, busy }
          : { label: t.useMaster, onPress: () => setTyping(true) }
      }
    >
      {why === 'none' ? (
        <>
          <Text>{t.none.text}</Text>
          <Link
            center
            label={t.none.open}
            onPress={() => void vault.openBiometricEnrolment().catch(() => undefined)}
          />
        </>
      ) : null}
      {why === 'weak' ? <Text>{t.weak}</Text> : null}
      {asksPassword ? (
        <PasswordField
          label={t.password}
          value={password}
          onChangeText={setPassword}
          onSubmitEditing={submit}
          error={error ?? undefined}
        />
      ) : error ? (
        <Text accessibilityLiveRegion="polite">{error}</Text>
      ) : null}
      {asksPassword ? <Link center label={t.recover} onPress={() => setRecovering(true)} /> : null}
      {canBrowse ? <Link center label={t.browse} onPress={onBrowse} /> : null}
    </PageState>
  );
}
