import type { BiometricPromptText } from '@ismou-workspace/mobile-pass-vault';
import { vault } from './bridge';

/**
 * Turns the fingerprint or face unlock on: one biometric check seals the vault key on this phone.
 * Browsing without unlocking comes with it (it needs it), and is turned off in the settings.
 */
export async function enableBiometrics(text: BiometricPromptText): Promise<void> {
  await vault.enableBiometricUnlock(text);
  await vault.setSuggestionsEnabled(true).catch(() => undefined);
}
