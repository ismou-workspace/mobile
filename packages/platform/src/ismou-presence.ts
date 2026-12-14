import { isIsmouInstalled } from '@ismou-workspace/mobile-account';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

/**
 * Whether the Ismou app is on the phone, looked at again each time the app comes back in front
 * (the person may have gone to install it); `undefined` until first read. Only read while
 * `needed`: an app with an account has no use for it.
 */
export function useIsmouInstalled(needed: boolean): boolean | undefined {
  const [installed, setInstalled] = useState<boolean>();
  useEffect(() => {
    if (!needed) return;
    let current = true;
    const read = () =>
      void isIsmouInstalled()
        .then((found) => current && setInstalled(found))
        .catch(() => current && setInstalled(true));
    read();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') read();
    });
    return () => {
      current = false;
      subscription.remove();
    };
  }, [needed]);
  return installed;
}

/**
 * Runs `retry` each time the app comes back in front while `waiting`: what the person did in the
 * Ismou app (signing in again, allowing the app) changes nothing Android tells this app about.
 */
export function useRetryOnReturn(waiting: boolean, retry: () => void): void {
  useEffect(() => {
    if (!waiting) return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') retry();
    });
    return () => subscription.remove();
  }, [waiting, retry]);
}
