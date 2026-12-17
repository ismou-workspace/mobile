import { type BiometricPromptText, vault } from './bridge';

/**
 * Turns the fingerprint or face unlock on: one biometric check seals the vault key on this phone. The
 * suggestions without unlocking come with it (they need it), and are turned off in the settings.
 * Rejects as `enableBiometricUnlock` does (`BIOMETRIC_CANCELLED` when the check is cancelled).
 */
export async function enableBiometrics(text: BiometricPromptText): Promise<void> {
  await vault.enableBiometricUnlock(text);
  await vault.setSuggestionsEnabled(true).catch(() => undefined);
}
