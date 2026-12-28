import { PageState } from '@ismou-workspace/mobile-ui';
import { useMessages } from '../translations';
import { PassMark } from './pass-mark';

export function Unreachable({ onRetry }: { onRetry: () => void }) {
  const t = useMessages().unreachable;
  return (
    <PageState
      mark={<PassMark />}
      title={t.title}
      text={t.text}
      action={{ label: t.retry, onPress: onRetry }}
    />
  );
}
