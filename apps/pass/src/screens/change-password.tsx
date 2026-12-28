import { Button, PasswordField, Sheet, Text, useToast } from '@ismou-workspace/mobile-ui';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useMessages } from '../translations';
import { vault, vaultErrorCode } from '../vault/bridge';
import { NewPasswordFields, useNewPassword } from './new-password';

/** A new master password, the current one asked first: the unlocked key alone isn't enough. */
export function ChangePasswordSheet({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  // Mounted only while shown, so what was typed is gone with it.
  return visible ? <Change onClose={onClose} /> : null;
}

function Change({ onClose }: { onClose: () => void }) {
  const t = useMessages();
  const words = t.changePassword;
  const toast = useToast();
  const password = useNewPassword();
  const [current, setCurrent] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<'current' | 'failed' | null>(null);

  const change = async () => {
    if (!(await password.check())) return;
    setBusy(true);
    setError(null);
    try {
      await vault.unlock(current);
      await vault.changePassword(password.password);
      toast({ message: words.done });
      onClose();
    } catch (failure) {
      setError(vaultErrorCode(failure) === 'WRONG_PASSWORD' ? 'current' : 'failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      visible
      onClose={onClose}
      title={words.title}
      foot={
        <>
          <Button label={words.cancel} variant="mist" onPress={onClose} />
          <Button label={words.submit} onPress={() => void change()} busy={busy} />
        </>
      }
    >
      <View style={styles.body}>
        <Text>{words.text}</Text>
        <PasswordField
          label={words.current}
          value={current}
          onChangeText={setCurrent}
          error={error === 'current' ? t.lock.wrong : undefined}
        />
        <NewPasswordFields value={password} label={words.password} confirmLabel={words.confirm} />
        {error === 'failed' ? <Text accessibilityLiveRegion="polite">{words.failed}</Text> : null}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({ body: { gap: 16, paddingHorizontal: 8 } });
