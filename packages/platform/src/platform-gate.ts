import {
  codeOf,
  type IsmouAccount,
  openIsmou,
  type TokenScope,
} from '@ismou-workspace/mobile-account';

/**
 * Where the device account stands with the app, until its session is open: what the app shows
 * meanwhile (`renderGate`). Signing in is never the app's own business: every step that needs the
 * person opens the Ismou app (`openIsmou`), which signs the account in and comes back.
 */
export type PlatformGate =
  /** The device account is read, or the app's session opened. */
  | { status: 'loading' }
  /** The Ismou app, which signs the account in, isn't on the phone. */
  | { status: 'ismou-missing' }
  /** No Ismou account on the device: signing in, in the Ismou app, signs every Ismou app in. */
  | { status: 'signed-out'; openIsmou: () => Promise<void> }
  /** The account must sign in again (its access ended). */
  | { status: 'sign-in-required'; account: IsmouAccount; openIsmou: () => Promise<void> }
  /** The account never allowed the app: signing in again shows it on the consent screen. */
  | { status: 'consent-required'; account: IsmouAccount; openIsmou: () => Promise<void> }
  /** The account's Ismou has no such app. */
  | { status: 'no-app'; account: IsmouAccount }
  /** The app couldn't be reached; `reason` is what failed, for whoever runs the server. */
  | { status: 'unreachable'; account: IsmouAccount; retry: () => void; reason?: string };

export { codeOf };

/** What a failure says: the last line, a native module's error ends with its cause. */
export function reasonOf(error: unknown): string | undefined {
  const message = error instanceof Error ? error.message : undefined;
  return (
    message
      ?.trim()
      .split('\n')
      .at(-1)
      ?.replace(/^.*Caused by: /, '') || undefined
  );
}

/**
 * Opens the Ismou app, asking it for the app's `scope` when one is given (the permission the app
 * needs, which the Ismou app asks the person to allow). A phone without it (`NOT_INSTALLED`) is
 * the gate's own state (`ismou-missing`), shown once the app looks again: nothing to tell here.
 */
export async function openIsmouQuietly(scope?: TokenScope): Promise<void> {
  try {
    await openIsmou(scope);
  } catch (error) {
    if (codeOf(error) !== 'NOT_INSTALLED') throw error;
  }
}

/**
 * What the app shows when the account's session at the app couldn't open, by the account
 * module's error code. Signing in again, or allowing the app's `scope`, happens in the Ismou app.
 */
export function gateOfFailure(
  code: string | undefined,
  account: IsmouAccount,
  retry: () => void,
  scope?: TokenScope,
  reason?: string,
): PlatformGate {
  const openIsmouFor = () => openIsmouQuietly(scope);
  switch (code) {
    case 'SIGNED_OUT':
      return { status: 'signed-out', openIsmou: openIsmouFor };
    // Signing in again is the Ismou app's main screen, never the consent: an account whose grant
    // ended still lists the permissions it allowed, which the consent would take for granted.
    case 'SIGN_IN_REQUIRED':
      return { status: 'sign-in-required', account, openIsmou: () => openIsmouQuietly() };
    case 'CONSENT_REQUIRED':
      return { status: 'consent-required', account, openIsmou: openIsmouFor };
    case 'NO_APP':
      return { status: 'no-app', account };
    default:
      return { status: 'unreachable', account, retry, reason };
  }
}
