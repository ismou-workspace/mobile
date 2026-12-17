import { ChoiceSheet, notify } from '@ismou-workspace/mobile-ui';
import { useEffect, useState } from 'react';
import { useMessages } from '../translations';
import { enableBiometrics } from '../vault/biometric';
import { vault, vaultErrorCode } from '../vault/bridge';

/** This phone's flag: the offer was shown once (answered or dismissed), so it is not made again. */
const ASKED_FLAG = 'biometricOfferAsked';

/**
 * The sheet that offers the fingerprint or face unlock, once per phone, the first time the vault is
 * open and a strong biometric is usable and not turned on yet. Any way of closing it ends the offer;
 * the settings keep the switch.
 */
export function BiometricOffer({ unlocked }: { unlocked: boolean }) {
  const t = useMessages();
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
    enableBiometrics({
      title: t.settings.biometricEnableTitle,
      subtitle: t.settings.biometricEnableSubtitle,
      cancel: t.settings.cancel,
    }).catch((error: unknown) => {
      if (vaultErrorCode(error) !== 'BIOMETRIC_CANCELLED') notify(t.settings.biometricFailed);
    });
  };

  return (
    <ChoiceSheet
      visible={visible}
      title={t.offer.title}
      message={t.offer.message}
      options={[
        { label: t.offer.enable, tone: 'primary', onPress: enable },
        { label: t.offer.later, tone: 'secondary', onPress: close },
      ]}
      onClose={close}
    />
  );
}
