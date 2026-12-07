import { AccountGate, IsmouApp } from '@ismou-workspace/mobile-ui';
import { QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { ArtemisAccessProvider } from '../api/access';
import { createQueryClient } from '../api/queries';
import { AccessGate } from '../features/layout/access-gate';
import { texts } from '../texts';

/**
 * Artemis: its sign-in while the device is signed out; signed in, and once the account reaches
 * Artemis, the drawer of its conversations, and over it the search, the projects, the settings and
 * the account, each pushed as a screen.
 */
export default function RootLayout() {
  const [client] = useState(createQueryClient);
  return (
    <IsmouApp app="artemis" name={texts.layout.appName}>
      <AccountGate>
        <QueryClientProvider client={client}>
          <ArtemisAccessProvider>
            <AccessGate>
              <Stack screenOptions={{ headerShown: false }}>
                <Stack.Screen name="(drawer)" />
                <Stack.Screen name="search" options={{ animation: 'fade' }} />
              </Stack>
            </AccessGate>
          </ArtemisAccessProvider>
        </QueryClientProvider>
      </AccountGate>
    </IsmouApp>
  );
}
