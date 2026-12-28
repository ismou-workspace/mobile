import type { ThreadEntry } from '@ismou-workspace/artemis-contracts/client';
import { colors, Notice, radii, Text } from '@ismou-workspace/mobile-ui';
import { Pressable, StyleSheet, View } from 'react-native';
import { ActionTrace } from '@/answers/action-trace';
import { AnswerBody, type AnswerContext } from '@/answers/answer-body';
import { Confirmation } from '@/answers/confirmation';
import { Proposal } from '@/answers/proposal';
import { useMessages } from '@/translations';

type ArtemisEntry = Extract<
  ThreadEntry,
  { kind: 'answer' | 'read' | 'wait' | 'trace' | 'stopped' | 'failed' }
>;

/** One thing of her side of the thread: a bubble, what she read, asks or did, how it ended. */
export function ArtemisMessage({
  entry,
  conversationId,
  context,
  onLongPress,
  onRetry,
}: {
  entry: ArtemisEntry;
  conversationId: string;
  context: AnswerContext;
  onLongPress: () => void;
  onRetry: () => void;
}) {
  const t = useMessages().message;
  switch (entry.kind) {
    case 'answer':
      return (
        <Pressable
          onLongPress={onLongPress}
          accessibilityActions={[{ name: 'longpress', label: t.actions }]}
          onAccessibilityAction={onLongPress}
          style={entry.part.kind === 'text' ? styles.bubble : styles.block}
        >
          <AnswerBody part={entry.part} context={context} />
        </Pressable>
      );
    case 'read':
      return (
        <Text variant="small">
          {entry.subjects.length === 1
            ? t.read(entry.subjects[0] ?? '')
            : t.readMany(entry.subjects.length)}
        </Text>
      );
    case 'wait': {
      const { wait, outcome } = entry;
      // A page's action is for the page that asked: the phone has none.
      if (wait.kind !== 'approval') return null;
      const Card = wait.approval.kind === 'proposal' ? Proposal : Confirmation;
      return <Card conversationId={conversationId} wait={wait} outcome={outcome} />;
    }
    case 'trace':
      return <ActionTrace conversationId={conversationId} trace={entry.trace} />;
    case 'stopped':
      return <Text variant="small">{t.stopped}</Text>;
    case 'failed':
      return (
        <View style={styles.wide}>
          <Notice
            tone="coral"
            title={t.failed}
            text={t.errors[entry.error]}
            action={{ label: t.tryAgain, onPress: onRetry }}
          />
        </View>
      );
  }
}

const styles = StyleSheet.create({
  bubble: {
    alignSelf: 'flex-start',
    maxWidth: '80%',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: radii.inner,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
  },
  block: { alignSelf: 'stretch' },
  wide: { alignSelf: 'stretch' },
});
