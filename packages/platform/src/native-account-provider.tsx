import {
  codeOf,
  getAccessToken,
  type IsmouAccount,
  type TokenScope,
  useIsmouAccount,
} from '@ismou-workspace/mobile-account';
import type * as React from 'react';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useIsmouInstalled, useRetryOnReturn } from './ismou-presence';
import { gateOfFailure, openIsmouQuietly, type PlatformGate } from './platform-gate';

const AccountContext = createContext<IsmouAccount | null>(null);

/** The device account, for an app under `NativeAccountProvider`. */
export function useAccount(): IsmouAccount {
  const account = useContext(AccountContext);
  if (!account) throw new Error('useAccount must be used under NativeAccountProvider.');
  return account;
}

type Check = { status: 'checking' } | { status: 'ready' } | { status: 'failed'; code?: string };

export interface NativeAccountProviderProps {
  /** What the app asks of the core's API for the account: a token of this scope must be mintable. */
  scope: Exclude<TokenScope, 'artemis'>;
  /** What shows until the account is signed in and allows the app's scope. */
  renderGate: (gate: PlatformGate) => React.ReactNode;
  children: React.ReactNode;
}

/**
 * For an app that uses the core's API directly (Contacts' sync), not an app's own API: the device's
 * Ismou account signed in, and the app's `scope` allowed (`renderGate` shows each step that
 * isn't). Like `NativePlatformProvider`, minus the app's session.
 */
export function NativeAccountProvider({ scope, renderGate, children }: NativeAccountProviderProps) {
  const account = useIsmouAccount();
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((count) => count + 1), []);
  const [check, setCheck] = useState<Check>({ status: 'checking' });

  // biome-ignore lint/correctness/useExhaustiveDependencies: each new attempt checks again.
  useEffect(() => {
    if (!account) return;
    let current = true;
    setCheck({ status: 'checking' });
    getAccessToken(scope).then(
      () => current && setCheck({ status: 'ready' }),
      (error: unknown) => current && setCheck({ status: 'failed', code: codeOf(error) }),
    );
    return () => {
      current = false;
    };
  }, [scope, account, attempt]);

  const ismouInstalled = useIsmouInstalled(account === null);
  useRetryOnReturn(check.status === 'failed', retry);

  if (account === undefined) return renderGate({ status: 'loading' });
  if (account === null) {
    if (ismouInstalled === undefined) return renderGate({ status: 'loading' });
    return renderGate(
      ismouInstalled
        ? { status: 'signed-out', openIsmou: openIsmouQuietly }
        : { status: 'ismou-missing' },
    );
  }
  if (check.status === 'checking') return renderGate({ status: 'loading' });
  if (check.status === 'failed') {
    return renderGate(gateOfFailure(check.code, account, retry, scope));
  }
  return <AccountContext.Provider value={account}>{children}</AccountContext.Provider>;
}
