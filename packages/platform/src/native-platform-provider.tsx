import {
  APP_SESSION_QUERY_KEY,
  AppSessionContext,
  type AuthenticatedAppSessionState,
  createQueryClient,
  fetchAppSessionState,
  setAppTransport,
  startLiveUpdates,
  type Visibility,
} from '@ismou-workspace/app-client';
import {
  type AppScope,
  getAccessToken,
  getAppUrl,
  type IsmouAccount,
  useIsmouAccount,
} from '@ismou-workspace/mobile-account';
import { MotionPreference } from '@ismou-workspace/mobile-ui';
import { LocaleProvider } from '@ismou-workspace/translations/react';
import {
  focusManager,
  type QueryClient,
  QueryClientProvider,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { randomUUID } from 'expo-crypto';
import type * as React from 'react';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { type ConsentState, useConsentStart } from './consent-start';
import { useIsmouInstalled, useRetryOnReturn } from './ismou-presence';
import { createNativeTransport, type NativeTransport } from './native-transport';
import { codeOf, gateOfFailure, openIsmouQuietly, type PlatformGate } from './platform-gate';

// `crypto.randomUUID`, which the clients use for new ids, isn't in React Native's runtime.
if (typeof globalThis.crypto?.randomUUID !== 'function') {
  const crypto = globalThis.crypto ?? ({} as Crypto);
  crypto.randomUUID = randomUUID as Crypto['randomUUID'];
  globalThis.crypto = crypto;
}

/** Whether the app is in front of the person: its live updates and refetches follow it. */
const appStateVisibility: Visibility = {
  visible: () => AppState.currentState === 'active',
  subscribe(onChange) {
    const subscription = AppState.addEventListener('change', onChange);
    return () => subscription.remove();
  },
};

// Queries refetch as the app comes back in front, as a page's do when its tab is shown.
focusManager.setEventListener((setFocused) =>
  appStateVisibility.subscribe(() => setFocused(appStateVisibility.visible())),
);

/** What the app knows of its platform once its session is open. */
export interface NativePlatform {
  transport: NativeTransport;
  account: IsmouAccount;
}

const NativePlatformContext = createContext<NativePlatform | null>(null);

/** The app's platform: its transport and the device account. Under `NativePlatformProvider`. */
export function useNativePlatform(): NativePlatform {
  const platform = useContext(NativePlatformContext);
  if (!platform) throw new Error('useNativePlatform must be used under NativePlatformProvider.');
  return platform;
}

type Opening =
  | { status: 'opening' }
  | { status: 'open'; transport: NativeTransport }
  | { status: 'failed'; code: string | undefined };

/** Opens the account's session at the app: its token, then the app's address. */
function useAppOpening(app: AppScope, account: IsmouAccount | null | undefined, attempt: number) {
  const [opening, setOpening] = useState<Opening>({ status: 'opening' });
  // biome-ignore lint/correctness/useExhaustiveDependencies: each new attempt opens the session again.
  useEffect(() => {
    if (!account) return;
    let current = true;
    setOpening({ status: 'opening' });
    void (async () => {
      try {
        await getAccessToken(app);
        // Artemis is part of the core: it is where the account's Ismou is.
        const url = app === 'artemis' ? account.server : await getAppUrl(app);
        if (!url) throw Object.assign(new Error('The app has no address.'), { code: 'NO_APP' });
        const transport = createNativeTransport(app, url);
        setAppTransport(transport);
        if (current) setOpening({ status: 'open', transport });
      } catch (error) {
        if (current) setOpening({ status: 'failed', code: codeOf(error) });
      }
    })();
    return () => {
      current = false;
    };
  }, [app, account, attempt]);
  return opening;
}

export interface NativePlatformProviderProps {
  /** The platform app this mobile app is a client of. */
  app: AppScope;
  /** What shows until the app's session is open. */
  renderGate: (gate: PlatformGate) => React.ReactNode;
  children: React.ReactNode;
}

/**
 * Makes a mobile app a client of its platform app, as `PlatformProvider` does a web page: the
 * device's Ismou account signed in, the account's session at the app opened (`renderGate` shows
 * each step), the app session read, its language spoken, and the queries kept fresh by the live
 * updates while the app is in front.
 */
export function NativePlatformProvider({ app, renderGate, children }: NativePlatformProviderProps) {
  const [queryClient] = useState(createQueryClient);
  return (
    <QueryClientProvider client={queryClient}>
      <AccountGate app={app} renderGate={renderGate} queryClient={queryClient}>
        {children}
      </AccountGate>
    </QueryClientProvider>
  );
}

/** Where the account stands for the app's session, for the consent start (`useConsentStart`). */
function consentStateOf(account: IsmouAccount | null | undefined, opening: Opening): ConsentState {
  if (account === undefined) return 'pending';
  if (account === null) return 'settled';
  if (opening.status === 'opening') return 'pending';
  return opening.status === 'failed' && opening.code === 'CONSENT_REQUIRED'
    ? 'required'
    : 'settled';
}

function AccountGate({
  app,
  renderGate,
  queryClient,
  children,
}: NativePlatformProviderProps & { queryClient: QueryClient }) {
  const account = useIsmouAccount();
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((count) => count + 1), []);
  const opening = useAppOpening(app, account, attempt);
  const ismouInstalled = useIsmouInstalled(account === null);
  // Back from the Ismou app, where the person may have signed in again or allowed the app.
  useRetryOnReturn(opening.status === 'failed', retry);
  const consentCard = useConsentStart(app, consentStateOf(account, opening), attempt);

  // Another account, or none: nothing of the last one stays.
  useEffect(() => {
    if (account?.accountId === undefined) queryClient.clear();
  }, [account?.accountId, queryClient]);

  if (account === undefined) return renderGate({ status: 'loading' });
  if (account === null) {
    if (ismouInstalled === undefined) return renderGate({ status: 'loading' });
    return renderGate(
      ismouInstalled
        ? { status: 'signed-out', openIsmou: openIsmouQuietly }
        : { status: 'ismou-missing' },
    );
  }
  if (opening.status === 'opening') return renderGate({ status: 'loading' });
  if (opening.status === 'failed') {
    // The consent is on its way in the browser: nothing to show until it comes back.
    if (opening.code === 'CONSENT_REQUIRED' && !consentCard)
      return renderGate({ status: 'loading' });
    return renderGate(gateOfFailure(opening.code, account, retry, app));
  }
  return (
    <NativePlatformContext.Provider value={{ transport: opening.transport, account }}>
      <SessionGate account={account} renderGate={renderGate} retry={retry}>
        {children}
      </SessionGate>
    </NativePlatformContext.Provider>
  );
}

/** The app session, its language, and the live updates, once the app is reached. */
function SessionGate({
  account,
  renderGate,
  retry,
  children,
}: {
  account: IsmouAccount;
  renderGate: NativePlatformProviderProps['renderGate'];
  retry: () => void;
  children: React.ReactNode;
}) {
  const { transport } = useNativePlatform();
  const session = useQuery({
    queryKey: APP_SESSION_QUERY_KEY,
    queryFn: async ({ signal }) => {
      const state = await fetchAppSessionState(signal);
      if (state.status !== 'unauthenticated') return state;
      // The app ended the session the device still keeps, and says so without a `401`.
      await transport.renewSession();
      return fetchAppSessionState(signal);
    },
  });
  const authenticated: AuthenticatedAppSessionState | undefined =
    session.data?.status === 'authenticated' ? session.data : undefined;

  if (session.isPending) return renderGate({ status: 'loading' });
  if (!authenticated) {
    const again = () => {
      void session.refetch();
      retry();
    };
    // An app no longer enrolled says so as a session it can't open: the account's Ismou has no
    // Artemis for it now.
    const status = session.data?.status === 'unenrolled' ? 'no-app' : 'unreachable';
    return renderGate({ status, account, retry: again });
  }
  return (
    <AppSessionContext.Provider value={authenticated}>
      <LocaleProvider locale={authenticated.preferences.locale}>
        <MotionPreference reduced={authenticated.preferences.reducedMotion}>
          <LiveUpdates />
          {children}
        </MotionPreference>
      </LocaleProvider>
    </AppSessionContext.Provider>
  );
}

/** Keeps the queries fresh while the app is in front (see the SDK's live updates). */
function LiveUpdates() {
  const queryClient = useQueryClient();
  useEffect(() => startLiveUpdates({ queryClient, visibility: appStateVisibility }), [queryClient]);
  return null;
}
