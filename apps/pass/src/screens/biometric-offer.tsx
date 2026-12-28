import { Button, Sheet, Text, useToast } from '@ismou-workspace/mobile-ui';
import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { useMessages } from '../translations';
import { enableBiometrics } from '../vault/biometric';
import { vault, vaultErrorCode } from '../vault/bridge';

/** This phone's flag: the offer was answered or dismissed once, so it is not made again. */
const ASKED_FLAG = 'biometricOfferAsked';

/** Offers the fingerprint or face unlock, once per phone, the first time it can be turned on. */
export function BiometricOffer({ unlocked }: { unlocked: boolean }) {
  const t = useMessages();
  const toast = useToast();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!unlocked) return setVisible(false);
    let current = true;
    Promise.all([vault.biometricStatus(), vault.localFlag(ASKED_FLAG)])
      .then(([status, asked]) => {
        if (current && status.available && !status.enabled && !asked) setVisible(true);
      })
      .catch(() => undefined);
    return () => {
      current = false;
    };
  }, [unlocked]);

  const close = () => {
    setVisible(false);
    void vault.setLocalFlag(ASKED_FLAG, true).catch(() => undefined);
  };

  const enable = () => {
    close();
    enableBiometrics({ ...t.lock.prompt, cancel: t.changePassword.cancel }).catch(
      (error: unknown) => {
        if (vaultErrorCode(error) !== 'BIOMETRIC_CANCELLED') toast({ message: t.offer.failed });
      },
    );
  };

  return (
    <Sheet
      visible={visible}
      onClose={close}
      title={t.offer.title}
      floating
      foot={
        <>
          <Button label={t.offer.later} variant="mist" onPress={close} />
          <Button label={t.offer.enable} onPress={enable} />
        </>
      }
    >
      <Text style={styles.text}>{t.offer.text}</Text>
    </Sheet>
  );
}

const styles = StyleSheet.create({ text: { paddingHorizontal: 8 } });
