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
  /** The permissions the account allowed so far, as `TokenScope.kt` names them (space-free). */
  granted: string[];
};

/**
 * What an access token is for: each app asks for its own (`TokenScope.kt`). `pass` is the app's
 * own API: an app token, which the core never accepts, as `contacts-app` is Contacts'. `artemis`,
 * `contacts` and `account` are tokens of the core's API (Artemis is the core's assistant).
 */
export type TokenScope = 'artemis' | 'contacts' | 'contacts-app' | 'account' | 'pass';

/** The apps the device's apps are clients of: Artemis, in the core, and Pass, with app tokens. */
export type AppScope = Extract<TokenScope, 'artemis' | 'pass'>;

/** The permissions each scope needs: mirrors `TokenScope.kt`, which is the reference. */
const PERMISSIONS: Record<TokenScope, readonly string[]> = {
  artemis: ['account:read', 'artemis:use'],
  account: ['account:read'],
  contacts: ['contacts.contact:read', 'contacts.contact:write'],
  'contacts-app': ['account:read'],
  pass: ['account:read'],
};

/**
 * What `scope` needs that `granted` (the account's) doesn't hold: `[]` when it is all allowed, or
 * the scope is unknown. Empty means nothing to ask the person.
 */
export function missingPermissions(
  scope: string | null | undefined,
  granted: readonly string[],
): string[] {
  if (!scope || !Object.hasOwn(PERMISSIONS, scope)) return [];
  return PERMISSIONS[scope as TokenScope].filter((permission) => !granted.includes(permission));
}

type Events = {
  onAccountChanged(event: { account: IsmouAccount | null }): void;
};

/** Where the apps are downloaded: there is no store. */
export const RELEASES_URL = 'https://github.com/ismou-workspace/mobile/releases';

/** An Ismou app of the phone. */
export type IsmouAppName = 'artemis' | 'contacts' | 'pass' | 'ismou';

declare class IsmouAccountModule extends NativeModule<Events> {
  getAccount(): Promise<IsmouAccount | null>;
  isIsmouInstalled(): Promise<boolean>;
  getInstalledApps(): Promise<IsmouAppName[]>;
  openApp(name: IsmouAppName): Promise<void>;
  openIsmou(scope?: TokenScope | null): Promise<void>;
  getAccessToken(scope: TokenScope): Promise<string>;
  invalidateAccessToken(token: string): Promise<void>;
  getAppUrl(app: AppScope | 'contacts'): Promise<string | null>;
}

const native = requireNativeModule<IsmouAccountModule>('IsmouAccount');

/** The device account, or `null` when the Ismou app has not signed in. */
export const getAccount = () => native.getAccount();

/** Whether the Ismou app, which signs the account in, is installed on the phone. */
export const isIsmouInstalled = () => native.isIsmouInstalled();

/** The Ismou apps installed on the phone. */
export const getInstalledApps = () => native.getInstalledApps();

/** Opens an Ismou app of the phone. Rejects with code `NOT_INSTALLED`. */
export const openApp = (name: IsmouAppName) => native.openApp(name);

/**
 * Opens the Ismou app, to sign in (or in again): it brings the person back to this app once
 * done. With `scope`, the consent for that scope (its permissions) opens straight in the browser,
 * on top of what was allowed before, and brings this app back, allowed or not: no screen of the
 * Ismou app in between. Without one, the Ismou app's own screen. Rejects with code `NOT_INSTALLED`
 * when the Ismou app is not on the phone.
 */
export const openIsmou = (scope?: TokenScope) => native.openIsmou(scope ?? null);

/**
 * A token for `scope`, from the account's authenticator: an access token of the core's API, or for
 * an app's own API (`AppScope`) the token of the account's session at the app, which every Ismou
 * app of the device shares (`Authorization: Bearer`, at `getAppUrl(app)`). Rejects with code
 * `SIGN_IN_REQUIRED` when the account must sign in again, `SIGNED_OUT` when there is none. Also
 * `NO_APP` (its Ismou has no such app) or `CONSENT_REQUIRED` (the account never allowed the app
 * or the scope: signing in again in the Ismou app shows it on the consent screen).
 */
export const getAccessToken = (scope: TokenScope) => native.getAccessToken(scope);

/** A token refused (a `401` of the core, or of the app): the next `getAccessToken` gets another. */
export const invalidateAccessToken = (token: string) => native.invalidateAccessToken(token);

/**
 * Where the app is (its URL, as the core's launcher gives it), known once a session of its scope
 * was opened; `null` before.
 */
export const getAppUrl = (app: AppScope | 'contacts') => native.getAppUrl(app);

/** The code an error of the account module carries (`CONSENT_REQUIRED`, `NO_APP`…). */
export const codeOf = (error: unknown) =>
  typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : undefined;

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
