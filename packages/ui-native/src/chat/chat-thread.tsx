import { type ReactNode, useEffect, useMemo, useRef } from 'react';
import { FlatList, ScrollView, StyleSheet, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { gutter, space } from '../theme/theme';

export type ChatThreadProps<Item> = {
  /** The messages, the first first. */
  items: readonly Item[];
  keyOf: (item: Item) => string;
  /** A message, by its place in the conversation (from the first). */
  renderItem: (item: Item, index: number) => ReactNode;
  /** Under the messages, above the keyboard: where the person writes. */
  composer: ReactNode;
  /** Before the first message, in the middle: the mascot, what the conversation is. */
  intro?: ReactNode;
  /** Above the composer: what to know of the conversation (temporary, long). */
  note?: ReactNode;
  /** The message to bring into view, in the middle (one opened from the search). */
  focusKey?: string;
};

/**
 * A conversation: its messages from the bottom up, the latest in view and followed as it is
 * written; the composer under them, lifted with the keyboard.
 */
export function ChatThread<Item>({
  items,
  keyOf,
  renderItem,
  composer,
  intro,
  note,
  focusKey,
}: ChatThreadProps<Item>) {
  const insets = useSafeAreaInsets();
  const list = useRef<FlatList<Item>>(null);
  // The list is drawn upside down, so it starts, and stays, at its end.
  const reversed = useMemo(() => [...items].reverse(), [items]);
  // The latest messages, read when the focus changes: an answer written meanwhile doesn't delay it.
  const latest = useRef({ reversed, keyOf });
  latest.current = { reversed, keyOf };

  useEffect(() => {
    if (focusKey === undefined) return;
    const timer = setTimeout(() => {
      const { reversed: shown, keyOf: keyOfItem } = latest.current;
      const index = shown.findIndex((item) => keyOfItem(item) === focusKey);
      if (index >= 0) list.current?.scrollToIndex({ index, viewPosition: 0.5, animated: true });
    }, 300);
    return () => clearTimeout(timer);
  }, [focusKey]);

  return (
    <KeyboardAvoidingView
      behavior="padding"
      keyboardVerticalOffset={insets.bottom}
      style={styles.fill}
    >
      {items.length === 0 ? (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.intro}
          style={styles.fill}
        >
          {intro}
        </ScrollView>
      ) : (
        <FlatList
          ref={list}
          inverted
          data={reversed}
          keyExtractor={keyOf}
          renderItem={({ item, index }) => <>{renderItem(item, items.length - 1 - index)}</>}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          contentContainerStyle={styles.messages}
          ItemSeparatorComponent={Separator}
          onScrollToIndexFailed={({ index, averageItemLength }) => {
            list.current?.scrollToOffset({ offset: index * averageItemLength, animated: false });
            setTimeout(
              () => list.current?.scrollToIndex({ index, viewPosition: 0.5, animated: true }),
              200,
            );
          }}
          style={styles.fill}
        />
      )}
      <View style={[styles.footer, { paddingBottom: insets.bottom + space.sm }]}>
        {note}
        {composer}
      </View>
    </KeyboardAvoidingView>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  intro: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.md,
    padding: gutter,
  },
  messages: { paddingHorizontal: gutter, paddingVertical: space.md },
  separator: { height: space.lg },
  footer: { gap: space.sm, paddingHorizontal: space.sm, paddingTop: space.xs },
});
