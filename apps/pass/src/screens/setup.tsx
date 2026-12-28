import { Button, Check, PageState, RescueKey, Text, useToast } from '@ismou-workspace/mobile-ui';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useMessages } from '../translations';
import { vault } from '../vault/bridge';
import { NewPasswordFields, useNewPassword } from './new-password';
import { PassMark } from './pass-mark';

/** The vault's first time: a master password, then the recovery key, shown once. */
export function SetupScreen({
  onCreated,
  onDone,
}: {
  /** The vault is being made: the screen stays until the key is saved, whatever the vault's state says. */
  onCreated: () => void;
  onDone: () => void;
}) {
  const t = useMessages();
  const password = useNewPassword();
  const [key, setKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const create = async () => {
    if (busy || !(await password.check())) return;
    setBusy(true);
    setFailed(false);
    onCreated();
    try {
      setKey((await vault.setUp(password.password)).recoveryKey);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  if (key) return <RecoveryKeyScreen recoveryKey={key} onDone={onDone} />;
  return (
    <PageState
      mark={<PassMark />}
      title={t.setup.title}
      text={t.setup.text}
      action={{ label: t.setup.continue, onPress: () => void create(), busy }}
    >
      <NewPasswordFields value={password} label={t.setup.password} confirmLabel={t.setup.confirm} />
      {failed ? <Text accessibilityLiveRegion="polite">{t.setup.failed}</Text> : null}
    </PageState>
  );
}

function RecoveryKeyScreen({ recoveryKey, onDone }: { recoveryKey: string; onDone: () => void }) {
  const t = useMessages().recoveryKey;
  const toast = useToast();
  const [saved, setSaved] = useState(false);

  const share = (as: 'text' | 'pdf') =>
    vault
      .shareRecoveryKey(as, {
        title: t.documentTitle,
        note: t.documentNote,
        fileName: t.fileName,
      })
      .catch(() => toast({ message: t.failed }));

  const finish = () => {
    void vault.forgetRecoveryKey().catch(() => undefined);
    onDone();
  };

  return (
    <PageState mark={<PassMark />} title={t.title} text={t.text}>
      <RescueKey value={recoveryKey} />
      <View style={styles.actions}>
        <Button
          label={t.copy}
          variant="mist"
          wide
          onPress={() =>
            void vault.copySecret(recoveryKey).then(() => toast({ message: t.copied }))
          }
        />
        <Button label={t.pdf} variant="mist" wide onPress={() => void share('pdf')} />
        <Button label={t.share} variant="mist" wide onPress={() => void share('text')} />
      </View>
      <Check checked={saved} onChange={setSaved} label={t.saved} />
      <Button label={t.finish} size="tall" wide disabled={!saved} onPress={finish} />
    </PageState>
  );
}

const styles = StyleSheet.create({ actions: { gap: 8 } });
