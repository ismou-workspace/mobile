import { type IsmouAccount, signIn } from '@ismou-workspace/mobile-account';

/**
 * Where the device account stands with the app, until its session is open: what the app shows
 * meanwhile (`renderGate`).
 */
export type PlatformGate =
  /** The device account is read, or the app's session opened. */
  | { status: 'loading' }
  /** No Ismou account on the device: signing in signs every Ismou app in. */
  | { status: 'signed-out'; signIn: () => Promise<void> }
  /** The account must sign in again (its access ended). */
  | { status: 'sign-in-required'; account: IsmouAccount; signIn: () => Promise<void> }
  /** The account never allowed the app: signing in again shows it on the consent screen. */
  | { status: 'consent-required'; account: IsmouAccount; allow: () => Promise<void> }
  /** The account's Ismou has no such app. */
  | { status: 'no-app'; account: IsmouAccount }
  /** The app couldn't be reached. */
  | { status: 'unreachable'; account: IsmouAccount; retry: () => void };

/** The code an error of the account module carries (`CONSENT_REQUIRED`, `NO_APP`…). */
export const codeOf = (error: unknown) =>
  typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : undefined;

/** Signs in, a person backing out (`CANCELLED`) included: nothing to tell them. */
export async function signInQuietly(): Promise<void> {
  try {
    await signIn();
  } catch (error) {
    if (codeOf(error) !== 'CANCELLED') throw error;
  }
}

/**
 * What the app shows when the account's session at the app couldn't open, by the account
 * module's error code. Signing in again, or allowing the app, opens it again.
 */
export function gateOfFailure(
  code: string | undefined,
  account: IsmouAccount,
  retry: () => void,
): PlatformGate {
  const again = async () => {
    await signInQuietly();
    retry();
  };
  switch (code) {
    case 'SIGNED_OUT':
      return { status: 'signed-out', signIn: signInQuietly };
    case 'SIGN_IN_REQUIRED':
      return { status: 'sign-in-required', account, signIn: again };
    case 'CONSENT_REQUIRED':
      return { status: 'consent-required', account, allow: again };
    case 'NO_APP':
      return { status: 'no-app', account };
    default:
      return { status: 'unreachable', account, retry };
  }
}
