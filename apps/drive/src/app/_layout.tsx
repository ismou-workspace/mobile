import { useIsmouAccount } from '@ismou-workspace/mobile-account';
import { refreshStorageRoots } from '@ismou-workspace/mobile-drive-provider';
import { AccountGate, IsmouApp } from '@ismou-workspace/mobile-ui';
import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { texts } from '../features/texts';

/**
 * Drive: its sign-in while the device is signed out; signed in, the drawer of its places, and over
 * it the folders, the search and the account, each pushed as a screen (Back, and Android's
 * predictive back, return).
 */
export default function RootLayout() {
  const account = useIsmouAccount();

  // Android's storage shows the drive only while an account is signed in.
  useEffect(() => {
    if (account !== undefined) void refreshStorageRoots().catch(() => undefined);
  }, [account]);

  return (
    <IsmouApp app="drive" name={texts.drive}>
      <AccountGate>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(drawer)" />
          <Stack.Screen name="folder/[id]" />
          <Stack.Screen name="search" options={{ animation: 'fade' }} />
          <Stack.Screen name="account" />
        </Stack>
      </AccountGate>
    </IsmouApp>
  );
}
