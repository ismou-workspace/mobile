import { Button, FormSection, ListRow, notify } from '@ismou-workspace/mobile-ui';
import { useEffect, useState } from 'react';
import { patchSettings } from '../domain/settings';
import { useMessages } from '../translations';
import { enableBiometrics } from '../vault/biometric';
import { type AutofillStatus, type BiometricStatus, vault, vaultErrorCode } from '../vault/bridge';
import { useVaultSettings } from '../vault/use-vault';

/**
 * The first steps, on the items list until they are done or dismissed: the autofill service, and the
 * fingerprint or face unlock. It reads its own state; the dismissal is kept with the vault's settings.
 */
export function OnboardingCard({ unlocked }: { unlocked: boolean }) {
  const t = useMessages();
  const { raw, settings, reload } = useVaultSettings(unlocked);
  const [autofill, setAutofill] = useState<AutofillStatus | null>(null);
  const [biometric, setBiometric] = useState<BiometricStatus | null>(null);

  useEffect(() => {
    vault
      .autofillStatus()
      .then(setAutofill)
      .catch(() => setAutofill(null));
    vault
      .biometricStatus()
      .then(setBiometric)
      .catch(() => setBiometric(null));
  }, []);

  if (!unlocked || settings === null || raw === null || settings.onboardingDismissed) return null;

  const autofillDone = autofill === null || autofill.autofill;
  const biometricDone = biometric === null || !biometric.available || biometric.enabled;
  if (autofillDone && biometricDone) return null;

  const dismiss = () => {
    vault
      .saveSettings(patchSettings(raw, { ...settings, onboardingDismissed: true }))
      .then(() => reload())
      .catch(() => notify(t.settings.saveFailed));
  };

  const enableBiometric = () => {
    enableBiometrics({
      title: t.settings.biometricEnableTitle,
      subtitle: t.settings.biometricEnableSubtitle,
      cancel: t.settings.cancel,
    })
      .then(() => vault.biometricStatus().then(setBiometric))
      .catch((error: unknown) => {
        if (vaultErrorCode(error) !== 'BIOMETRIC_CANCELLED') notify(t.settings.biometricFailed);
      });
  };

  return (
    <FormSection title={t.onboarding.title} footer={t.onboarding.description}>
      {!autofillDone ? (
        <ListRow title={t.onboarding.autofill} description={t.onboarding.autofillDescription} />
      ) : null}
      {!biometricDone ? <Button label={t.onboarding.biometric} onPress={enableBiometric} /> : null}
      <Button label={t.onboarding.dismiss} tone="secondary" onPress={dismiss} />
    </FormSection>
  );
}
