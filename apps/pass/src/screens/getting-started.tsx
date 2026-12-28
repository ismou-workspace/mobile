import { Button, Link, Row, RowGroup } from '@ismou-workspace/mobile-ui';
import { CheckIcon, FingerprintIcon, TextboxIcon } from 'phosphor-react-native';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useMessages } from '../translations';
import { enableBiometrics } from '../vault/biometric';
import { vault } from '../vault/bridge';

const HIDDEN_FLAG = 'gettingStartedHidden';

/** The two things that make Pass worth it on a phone, until they are done or the card is hidden. */
export function GettingStarted() {
  const t = useMessages();
  const [state, setState] = useState<{ autofill: boolean; fingerprint: boolean | null }>();

  const read = useCallback(async () => {
    try {
      const [hidden, autofill, biometric] = await Promise.all([
        vault.localFlag(HIDDEN_FLAG),
        vault.autofillStatus(),
        vault.biometricStatus(),
      ]);
      setState(
        hidden
          ? undefined
          : {
              autofill: autofill.autofill,
              // `null`: this phone has no fingerprint or face to offer.
              fingerprint: biometric.enabled ? true : biometric.available ? false : null,
            },
      );
    } catch {
      setState(undefined);
    }
  }, []);

  useEffect(() => {
    void read();
    const appState = AppState.addEventListener('change', (next) => {
      if (next === 'active') void read();
    });
    return () => appState.remove();
  }, [read]);

  if (!state || (state.autofill && state.fingerprint !== false)) return null;

  const end = (done: boolean, onPress: () => void) =>
    done ? (
      <CheckIcon size={24} weight="bold" />
    ) : (
      <Button label={t.start.turnOn} variant="mist" size="small" onPress={onPress} />
    );

  return (
    <RowGroup>
      <Row
        media={<TextboxIcon size={24} />}
        title={t.start.autofill.title}
        detail={t.start.autofill.detail}
        end={end(state.autofill, () => void vault.openAutofillSettings().catch(() => undefined))}
      />
      {state.fingerprint === null ? null : (
        <Row
          media={<FingerprintIcon size={24} />}
          title={t.start.fingerprint.title}
          detail={t.start.fingerprint.detail}
          end={end(state.fingerprint, () => {
            void enableBiometrics({ ...t.lock.prompt, cancel: t.changePassword.cancel })
              .then(read)
              .catch(() => undefined);
          })}
        />
      )}
      <Link
        label={t.start.hide}
        onPress={() => {
          setState(undefined);
          void vault.setLocalFlag(HIDDEN_FLAG, true).catch(() => undefined);
        }}
      />
    </RowGroup>
  );
}
