import { AccountScreen } from '@ismou-workspace/mobile-ui';
import { useRouter } from 'expo-router';

/** The device's Ismou account, which Artemis shares with the other apps. */
export default function Account() {
  const router = useRouter();
  return <AccountScreen onBack={() => router.back()} />;
}
