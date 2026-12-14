import { type NativeModule, requireNativeModule } from 'expo';
import { useEffect, useState } from 'react';

type Events = {
  onReturnToChanged(event: { returnTo: string | null }): void;
};

declare class IsmouAuthenticatorModule extends NativeModule<Events> {
  getReturnTo(): Promise<string | null>;
  signIn(server: string): Promise<void>;
  signOut(): Promise<void>;
  checkSession(): Promise<boolean>;
  returnToApp(packageName: string): Promise<void>;
}

const native = requireNativeModule<IsmouAuthenticatorModule>('IsmouAuthenticator');

/**
 * Signs the device in to the Ismou at `server` (its address, with or without `https://`): the
 * core's sign-in page opens in the browser. Rejects with `CANCELLED` when the person backs out,
 * `SIGN_IN_FAILED` (with the reason) when the core refuses or can't be reached.
 */
export const signIn = (server: string) => native.signIn(server);

/** Signs the device out of every Ismou app, and revokes its access at the core. */
export const signOut = () => native.signOut();

/**
 * Whether the account's sign-in still holds: `false` once the core revoked it (the person must
 * sign in again). Rejects with `UNREACHABLE` when the core can't be reached, `SIGNED_OUT` when
 * there is no account.
 */
export const checkSession = () => native.checkSession();

/** Back to an Ismou app (its package name), closing this one's screen. */
export const returnToApp = (packageName: string) => native.returnToApp(packageName);

/** The Ismou app that asked for this one, to go back to once done; `null` when opened on its own. */
export function useReturnTo(): string | null {
  const [returnTo, setReturnTo] = useState<string | null>(null);
  useEffect(() => {
    let current = true;
    const subscription = native.addListener('onReturnToChanged', (event) =>
      setReturnTo(event.returnTo),
    );
    void native.getReturnTo().then((found) => {
      if (current) setReturnTo(found);
    });
    return () => {
      current = false;
      subscription.remove();
    };
  }, []);
  return returnTo;
}
