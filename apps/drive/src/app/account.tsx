import { AccountScreen, Files, SettingsRow } from '@ismou-workspace/mobile-ui';
import { useRouter } from 'expo-router';
import { texts } from '../features/texts';

/** The account, and where else the drive shows on the phone. */
export default function Account() {
  const router = useRouter();
  return (
    <AccountScreen onBack={() => router.back()}>
      <SettingsRow icon={Files} title={texts.filesApp} description={texts.filesAppHint} />
    </AccountScreen>
  );
}
