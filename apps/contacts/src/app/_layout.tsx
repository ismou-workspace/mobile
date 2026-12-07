import { AccountGate, IsmouApp } from '@ismou-workspace/mobile-ui';
import { Stack } from 'expo-router';
import { texts } from '../texts';

/** Contacts: its sign-in while the device is signed out; signed in, its screen, the account over it. */
export default function RootLayout() {
  return (
    <IsmouApp app="contacts" name={texts.name}>
      <AccountGate>
        <Stack screenOptions={{ headerShown: false }} />
      </AccountGate>
    </IsmouApp>
  );
}
