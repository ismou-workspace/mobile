import { SYNC_AUTHORITIES } from '@ismou-workspace/mobile-native-core';
import { BridgeScreen } from '@ismou-workspace/mobile-ui';
import { useRouter } from 'expo-router';
import { PermissionsAndroid } from 'react-native';
import { texts } from '../texts';

const PERMISSIONS = [
  PermissionsAndroid.PERMISSIONS.READ_CALENDAR,
  PermissionsAndroid.PERMISSIONS.WRITE_CALENDAR,
];

/** Ismou's calendars in the phone's calendar app: the access it needs, how the sync goes. */
export default function Home() {
  const router = useRouter();
  return (
    <BridgeScreen
      headline={texts.headline}
      description={texts.description}
      authority={SYNC_AUTHORITIES.calendar}
      permissions={PERMISSIONS}
      permissionsReason={texts.permissionsReason}
      countLabel={texts.countLabel}
      openApp={{
        label: texts.openApp,
        description: texts.openAppHint,
        url: `content://com.android.calendar/time/${Date.now()}`,
      }}
      footnote={texts.footnote}
      onOpenAccount={() => router.push('/account')}
    />
  );
}
