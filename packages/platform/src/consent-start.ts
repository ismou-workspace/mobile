import type { TokenScope } from '@ismou-workspace/mobile-account';
import { useEffect, useState } from 'react';
import { openIsmouQuietly } from './platform-gate';

/**
 * Where the account stands for an app's permission: `required` while the session lacks it (the
 * consent is needed), `pending` while it is read again, `settled` once it is not in question
 * (opened, signed out, another failure).
 */
export type ConsentState = 'required' | 'pending' | 'settled';

/**
 * A missing permission (`CONSENT_REQUIRED`) is allowed on the core's consent page, which the
 * Ismou app opens for it by itself, once, straight in the browser: no card in the app. The app
 * comes back in front when that is done (allowed, cancelled or failed) and looks again. Only if
 * the permission is still missing then does the gate show its card, with "Try again".
 *
 * `attempt` counts the app's looks (`useRetryOnReturn` raises it on each return). Returns whether
 * the card shows.
 */
export function useConsentStart(scope: TokenScope, state: ConsentState, attempt: number): boolean {
  // The look at which the Ismou app was opened for the consent; `null` while none was.
  const [asked, setAsked] = useState<number | null>(null);
  // The Ismou app could not be opened: there is no browser to wait for.
  const [refused, setRefused] = useState(false);

  useEffect(() => {
    if (state === 'pending') return;
    if (state === 'settled') {
      setAsked(null);
      setRefused(false);
      return;
    }
    if (asked !== null) return;
    setAsked(attempt);
    openIsmouQuietly(scope).catch(() => setRefused(true));
  }, [state, asked, attempt, scope]);

  return state === 'required' && asked !== null && (refused || attempt > asked);
}
