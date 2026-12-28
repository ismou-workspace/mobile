import { useEffect, useState } from 'react';
import { useNativePlatform } from './native-platform-provider';

/** A picture's source as React Native's `Image` takes it: its address, and the headers it needs. */
export interface AppImageSource {
  uri: string;
  headers?: Record<string, string>;
}

/**
 * The source of a picture at `url`: one of the app's (its files, its pictures, the core's through
 * its relay) carries the session's token, as the app serves those to the account only; one from
 * elsewhere goes as it is. `undefined` until the token is known, or without `url`.
 */
export function useAppImage(url: string | undefined): AppImageSource | undefined {
  const { transport } = useNativePlatform();
  const ownBase = transport.url('/');
  const own = url?.startsWith(ownBase) ?? false;
  const [headers, setHeaders] = useState<Record<string, string>>();

  useEffect(() => {
    if (!own) return;
    let current = true;
    void transport.authorization().then((found) => {
      if (current) setHeaders(found);
    });
    return () => {
      current = false;
    };
  }, [own, transport]);

  if (!url) return undefined;
  if (!own) return { uri: url };
  return headers ? { uri: url, headers } : undefined;
}
