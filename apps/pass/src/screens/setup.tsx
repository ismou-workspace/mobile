import { AppIcon, Banner, Button, CopyRow, notify, SecureField } from '@ismou-workspace/mobile-ui';
import { KeyboardStatusScreen } from '@ismou-workspace/mobile-ui/keyboard';
import { useState } from 'react';
import { PASS_BRAND } from '../brand';
import { copyText } from '../clipboard';
import { MIN_MASTER_PASSWORD, masterPasswordProblem } from '../domain/password-rules';
import { isStrongEnough } from '../domain/strength';
import { useMessages } from '../translations';
import { vault } from '../vault/bridge';

interface SetupScreenProps {
  /** Set once the vault exists: the recovery key is shown until the person has kept it. */
  recoveryKey: string | null;
  onCreated: (recoveryKey: string) => void;
  onSaved: () => void;
}

/** The first run: the master password, typed twice, then the recovery key, shown once. */
export function SetupScreen({ recoveryKey, onCreated, onSaved }: SetupScreenProps) {
  const t = useMessages();
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const mark = <AppIcon brand={PASS_BRAND} size={72} label={t.app.name} />;

  if (recoveryKey !== null) {
    return (
      <KeyboardStatusScreen
        mark={mark}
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
        <Button label={t.setup.saved} onPress={onSaved} />
      </KeyboardStatusScreen>
    );
  }

  const submit = async () => {
    if (busy) return;
    const problem = masterPasswordProblem(password, again);
    if (problem === 'short') return setFailure(t.setup.tooShort(MIN_MASTER_PASSWORD));
    if (problem === 'mismatch') return setFailure(t.setup.mismatch);
    setBusy(true);
    setFailure(null);
    try {
      if (!(await isStrongEnough(password))) {
        setFailure(t.setup.tooWeak);
        return;
      }
      const created = await vault.setUp(password);
      setPassword('');
      setAgain('');
      onCreated(created.recoveryKey);
    } catch {
      setFailure(t.setup.failed);
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardStatusScreen mark={mark} title={t.setup.title} description={t.setup.description}>
      <SecureField
        label={t.setup.password}
        hint={t.setup.tooShort(MIN_MASTER_PASSWORD)}
        value={password}
        onChangeText={setPassword}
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
      <Button label={t.setup.create} onPress={() => void submit()} busy={busy} />
    </KeyboardStatusScreen>
  );
}
