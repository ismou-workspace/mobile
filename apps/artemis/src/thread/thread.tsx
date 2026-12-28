import type { ArtemisUIMessage } from '@ismou-workspace/artemis-contracts';
import { isRunning, type ThreadEntry, textOf } from '@ismou-workspace/artemis-contracts/client';
import { colors, Skeleton, Text } from '@ismou-workspace/mobile-ui';
import { useLocale } from '@ismou-workspace/translations/react';
import { type ReactElement, useEffect, useRef, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import type { AnswerContext } from '@/answers/answer-body';
import { useMessages } from '@/translations';
import { ArtemisMessage } from './artemis-message';
import { BottomButton } from './bottom-button';
import { dayLabel } from './day-label';
import type { Pressed } from './message-sheet';
import { Attachments, PersonMessage, SteerMessage } from './person-message';
import { Versions } from './versions';

/** Past this many dp from the latest message, the way back shows. */
const AWAY_DP = 120;

export interface ThreadProps {
  entries: readonly ThreadEntry[];
  messages: readonly ArtemisUIMessage[];
  conversationId: string;
  /** The context each answer is drawn from. */
  contextOf: (messageId: string) => AnswerContext;
  /** A message to bring into view (from the search). */
  focusedId: string | undefined;
  busy: boolean;
  /** Under the last message once she has taken it in and is not answering. */
  seenId: string | undefined;
  /** Under the thread: suggested questions. */
  footer: ReactElement | undefined;
  loadingBefore: boolean;
  onLoadBefore: () => void;
  onLoadAfter: () => void;
  onPressed: (pressed: Pressed) => void;
  onRetry: (message: ArtemisUIMessage) => void;
  onSelectVersion: (messageId: string) => void;
}

/** The conversation, its latest message at the bottom; older ones are read as one scrolls up. */
export function Thread(props: ThreadProps) {
  const { entries, messages, focusedId, footer } = props;
  const t = useMessages();
  const locale = useLocale();
  const list = useRef<FlatList<ThreadEntry>>(null);
  const [away, setAway] = useState(false);
  const [fresh, setFresh] = useState(false);
  // The list is inverted: its first item is the latest.
  const data = [...entries].reverse();
  const byId = new Map(messages.map((message) => [message.id, message]));
  const latest = data[0]?.key;

  useEffect(() => {
    if (away) setFresh(true);
  }, [latest]);

  const focusedAt = data.findIndex(
    (entry) => 'messageId' in entry && entry.messageId === focusedId,
  );
  useEffect(() => {
    if (focusedAt >= 0) list.current?.scrollToIndex({ index: focusedAt, viewPosition: 0.5 });
  }, [focusedAt]);

  const draw = (entry: ThreadEntry) => {
    if (entry.kind === 'day') {
      return (
        <Text variant="small" style={styles.day}>
          {dayLabel(entry.date, new Date(), locale, t.page)}
        </Text>
      );
    }
    const message = byId.get(entry.messageId);
    const press = (bubble?: string) => {
      if (message) props.onPressed({ message, bubble });
    };
    if (entry.kind === 'attachments') return <Attachments entry={entry} />;
    if (entry.kind === 'steer') return <SteerMessage entry={entry} />;
    if (entry.kind === 'message') {
      return (
        <PersonMessage
          text={entry.text}
          reaction={entry.reaction}
          onLongPress={() => press(entry.text)}
        />
      );
    }
    return (
      <ArtemisMessage
        entry={entry}
        conversationId={props.conversationId}
        context={props.contextOf(entry.messageId)}
        onLongPress={() =>
          press(
            entry.kind === 'answer' && entry.part.kind === 'text'
              ? entry.part.markdown
              : message && textOf(message.parts),
          )
        }
        onRetry={() => message && props.onRetry(message)}
      />
    );
  };

  return (
    <View style={styles.fill}>
      <FlatList
        ref={list}
        inverted
        data={data}
        keyExtractor={(entry) => entry.key}
        renderItem={({ item, index }) => {
          const message = 'messageId' in item ? byId.get(item.messageId) : undefined;
          // Under a message's last item: its versions, and "Seen".
          const newer = data[index - 1];
          const last = !newer || !('messageId' in newer) || newer.messageId !== message?.id;
          return (
            <View
              style={[
                styles.item,
                item.joinsPrevious && styles.joined,
                message?.id === focusedId && styles.focused,
              ]}
            >
              {draw(item)}
              {message && last && !isRunning(message) ? (
                <View style={item.side === 'person' ? styles.right : styles.left}>
                  <Versions
                    message={message}
                    disabled={props.busy}
                    onSelect={props.onSelectVersion}
                  />
                </View>
              ) : null}
              {message?.id === props.seenId && last ? (
                <Text variant="small" style={styles.seen}>
                  {t.message.seen}
                </Text>
              ) : null}
            </View>
          );
        }}
        // Inverted, the header is under the thread.
        ListHeaderComponent={footer}
        ListFooterComponent={props.loadingBefore ? <Skeleton rows={1} /> : undefined}
        onEndReached={props.onLoadBefore}
        onStartReached={props.onLoadAfter}
        maintainVisibleContentPosition={{ minIndexForVisible: 0, autoscrollToTopThreshold: 40 }}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        accessibilityLiveRegion="polite"
        onScroll={(event) => {
          const next = event.nativeEvent.contentOffset.y > AWAY_DP;
          setAway(next);
          if (!next) setFresh(false);
        }}
        scrollEventThrottle={64}
        onScrollToIndexFailed={({ index, averageItemLength }) =>
          list.current?.scrollToOffset({ offset: index * averageItemLength })
        }
      />
      {away ? (
        <BottomButton fresh={fresh} onPress={() => list.current?.scrollToOffset({ offset: 0 })} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { paddingHorizontal: 16, paddingVertical: 8 },
  item: { marginTop: 12, gap: 4 },
  joined: { marginTop: 4 },
  focused: { backgroundColor: colors.mist, borderRadius: 16 },
  right: { alignItems: 'flex-end' },
  left: { alignItems: 'flex-start' },
  seen: { alignSelf: 'flex-end' },
  day: { alignSelf: 'center' },
});
