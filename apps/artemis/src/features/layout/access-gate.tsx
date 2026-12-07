import { getAppUrl } from '@ismou-workspace/mobile-account';
import {
  ArrowSquareOut,
  Button,
  Canvas,
  EmptyState,
  Key,
  messages,
  Spinner,
  Stack,
  WarningCircle,
} from '@ismou-workspace/mobile-ui';
import type { ReactNode } from 'react';
import { Linking } from 'react-native';
import { useArtemisAccess } from '../../api/access';
import { texts } from '../../texts';

const t = texts.phone.access;

/** Opens Artemis in the browser: the account allows it there, once. */
async function openInBrowser() {
  const url = await getAppUrl('artemis').catch(() => null);
  if (url) await Linking.openURL(url).catch(() => undefined);
}

/**
 * Artemis, once the device's account reaches it; until then, why it can't: Artemis isn't installed
 * on this Ismou, the account never allowed it (it does in the browser), or it can't be reached.
 */
export function AccessGate({ children }: { children: ReactNode }) {
  const access = useArtemisAccess();
  if (access.status === 'ready') return children;
  if (access.status === 'loading') {
    return (
      <Canvas>
        <Spinner fill />
      </Canvas>
    );
  }
  const { code, message } = access.failure;
  const state =
    code === 'APP_REFUSED'
      ? {
          icon: Key,
          title: t.refusedTitle,
          description: t.refused,
          action: (
            <Stack gap="sm" align="center">
              <Button
                label={t.openInBrowser}
                icon={ArrowSquareOut}
                onPress={() => void openInBrowser()}
              />
              <Button label={messages.tryAgain} variant="ghost" onPress={access.retry} />
            </Stack>
          ),
        }
      : code === 'NO_APP'
        ? { icon: WarningCircle, title: t.noAppTitle, description: t.noApp }
        : {
            icon: WarningCircle,
            title: t.failedTitle,
            description: message,
            action: <Button label={messages.tryAgain} variant="outline" onPress={access.retry} />,
          };
  return (
    <Canvas style={{ justifyContent: 'center' }}>
      <EmptyState {...state} />
    </Canvas>
  );
}
