import { PageState } from '@ismou-workspace/mobile-ui';
import { useMessages } from '../translations';
import { vault } from '../vault/bridge';
import { PassMark } from './pass-mark';

/** The server refused a save made by Android: the login is still held, to try again or drop. */
export function SaveFailed() {
  const t = useMessages().saved.failed;
  return (
    <PageState
      mark={<PassMark />}
      title={t.title}
      action={{
        label: t.retry,
        onPress: () => void vault.completeUnlock().catch(() => undefined),
      }}
      secondary={{
        label: t.drop,
        onPress: () => void vault.completePick({ cancelled: true }).catch(() => undefined),
      }}
    />
  );
}
