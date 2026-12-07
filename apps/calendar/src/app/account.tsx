import { AccountScreen } from '@ismou-workspace/mobile-ui';
import { useRouter } from 'expo-router';

export default function Account() {
  const router = useRouter();
  return <AccountScreen onBack={() => router.back()} />;
}
