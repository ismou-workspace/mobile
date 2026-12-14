import { type NativeModule, requireNativeModule } from 'expo';
import { useEffect, useState } from 'react';

/** The Ismou account of the device, shared by every Ismou app. */
export type IsmouAccount = {
  /** Its email: the name Android shows in its accounts. */
  name: string;
  /** The address of its Ismou. */
  server: string;
  /** Its id at the core: the owner of its own entities. */
  accountId: string;
  displayName: string;
};

/**
 * What an access token is for: each app asks for its own (`TokenScope.kt`). `artemis` is
 * Artemis's own API: an app token, which the core never accepts.
 */
export type TokenScope = 'artemis';

/** The apps whose own API the device calls, with app tokens. */
export type AppScope = Extract<TokenScope, 'artemis'>;

type Events = {
  onAccountChanged(event: { account: IsmouAccount | null }): void;
};

declare class IsmouAccountModule extends NativeModule<Events> {
  getAccount(): Promise<IsmouAccount | null>;
  signIn(server: string | null): Promise<IsmouAccount | null>;
  signOut(): Promise<void>;
  getAccessToken(scope: TokenScope): Promise<string>;
  invalidateAccessToken(token: string): Promise<void>;
  getAppUrl(app: AppScope): Promise<string | null>;
}

const native = requireNativeModule<IsmouAccountModule>('IsmouAccount');

/** The device account, or `null` when no Ismou app is signed in. */
export const getAccount = () => native.getAccount();

/**
 * Signs the device in, for every Ismou app at once. Without `server`, Android's sign-in screen
 * asks for it. Rejects with code `CANCELLED` when the person backs out.
 */
export const signIn = (server?: string) => native.signIn(server ?? null);

/** Signs the device out of every Ismou app, and revokes its access. */
export const signOut = () => native.signOut();

/**
 * A token for `scope`, from the account's authenticator: an access token of the core's API, or for
 * an app's own API (`AppScope`) the token of the account's session at the app, which every Ismou
 * app of the device shares (`Authorization: Bearer`, at `getAppUrl(app)`). Rejects with code
 * `SIGN_IN_REQUIRED` when the account must sign in again, `SIGNED_OUT` when there is none. For an
 * app's API, also `NO_APP` (its Ismou has no such app) or `CONSENT_REQUIRED` (the account never
 * allowed the app: `signIn()` again shows it on the consent screen).
 */
export const getAccessToken = (scope: TokenScope) => native.getAccessToken(scope);

/** A token refused (a `401` of the core, or of the app): the next `getAccessToken` gets another. */
export const invalidateAccessToken = (token: string) => native.invalidateAccessToken(token);

/**
 * Where the app is (its URL, as the core's launcher gives it), known once a session of its scope
 * was opened; `null` before.
 */
export const getAppUrl = (app: AppScope) => native.getAppUrl(app);

/** Follows the device account; `undefined` while it is read. */
export function useIsmouAccount(): IsmouAccount | null | undefined {
  const [account, setAccount] = useState<IsmouAccount | null>();
  useEffect(() => {
    let current = true;
    const subscription = native.addListener('onAccountChanged', (event) =>
      setAccount(event.account),
    );
    void native.getAccount().then((found) => {
      if (current) setAccount(found);
    });
    return () => {
      current = false;
      subscription.remove();
    };
  }, []);
  return account;
}
