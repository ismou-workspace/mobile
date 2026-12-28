import { useNativePlatform } from '@ismou-workspace/mobile-platform';
import { useCallback } from 'react';
import { Linking } from 'react-native';

/** Opens a page of the core's web client in the browser; a full address goes as it is. */
export function useOpenWeb() {
  const { account } = useNativePlatform();
  return useCallback(
    (path: string) => void Linking.openURL(new URL(path, account.server).href),
    [account.server],
  );
}
