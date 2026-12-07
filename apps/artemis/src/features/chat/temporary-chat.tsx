import { KEEP_ALIVE_INTERVAL_MS, type TemporaryMode } from '@ismou-workspace/artemis-contracts';
import { Alert, Badge, Detective, Inline, Stack, Text } from '@ismou-workspace/mobile-ui';
import { useEffect } from 'react';
import { keepConversationAlive } from '../../api/artemis';
import { texts } from '../../texts';

const t = texts.chat.temporary;

const noticeOf = (mode: TemporaryMode) =>
  mode === 'unpersonalized' ? `${t.notice} ${t.anonymous}` : t.notice;

/** Under the mascot of a new temporary conversation: what becomes of it. */
export function TemporaryChatIntro({ mode }: { mode: TemporaryMode }) {
  return (
    <Stack gap="xs" align="center">
      <Inline gap="sm">
        <Text variant="subheading">{t.title}</Text>
        {mode === 'unpersonalized' ? <Badge label={t.notPersonalized} /> : null}
      </Inline>
      <Text variant="small" tone="muted" align="center">
        {noticeOf(mode)}
      </Text>
    </Stack>
  );
}

/** Above the composer of a temporary conversation: that it won't stay. */
export function TemporaryChatNote({ mode }: { mode: TemporaryMode }) {
  return <Alert icon={Detective} title={noticeOf(mode)} />;
}

/**
 * Keeps a temporary conversation while it is shown: Artemis deletes one an hour after the last
 * screen showing it said so. Silent when it fails: the next beat tries again.
 */
export function useKeepAlive(conversationId: string | undefined, temporary: boolean) {
  useEffect(() => {
    if (!conversationId || !temporary) return;
    const beat = () => {
      keepConversationAlive(conversationId).catch(() => undefined);
    };
    beat();
    const timer = setInterval(beat, KEEP_ALIVE_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [conversationId, temporary]);
}
