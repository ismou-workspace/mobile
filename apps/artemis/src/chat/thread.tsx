import type { ArtemisUIMessage } from '@ismou-workspace/artemis-contracts';
import { useColors } from '@ismou-workspace/mobile-ui';
import { CaretDownIcon } from 'phosphor-react-native';
import {
  type ComponentRef,
  type ReactElement,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  FlatList,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller';
import Animated, {
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
} from 'react-native-reanimated';
import { useMessages } from '@/translations';

/** Within this many pixels of the end, the conversation counts as at its end. */
const AT_BOTTOM_PX = 60;
/**
 * The room under the last message, below the spacing: the composer's fade, which covers the messages
 * above the card. A spacer of the list itself, so scrolling to the end includes it.
 */
const BOTTOM_ROOM = 28;
/** Between the button back to the end and the composer. */
const JUMP_GAP = 8;

export interface ThreadProps {
  messages: readonly ArtemisUIMessage[];
  renderMessage: (message: ArtemisUIMessage, index: number) => ReactElement;
  /** Shown instead of the messages while there are none. */
  intro: ReactNode;
  /** Under the messages. */
  footer?: ReactNode;
  composer: ReactNode;
  /** How many messages wait in the footer: one more brings the thread to its end. */
  pendingCount?: number;
  /** Changes when the conversation does: it opens at its end again. */
  conversationKey: string;
  /** A message to bring into view (the one being edited). */
  focusedId?: string;
  /** A message's key on screen: a message keeps it when the server takes its place (no remount). */
  keyOf: (message: ArtemisUIMessage) => string;
  /** The room above the first message: what a bar floating over the top takes. */
  topRoom?: number;
}

/**
 * The messages above the composer. As the keyboard opens, it behaves as a chat does: while the
 * messages are shorter than the room above the composer, that room shrinks; once they fill it, the
 * whole thread moves up by the rest, the conversation scrolling with the composer. The keyboard's
 * own animation drives both, frame by frame (edge-to-edge, the window doesn't resize). The thread
 * stays at its end while it grows (an answer being written), until the person drags it; a button
 * then brings them back to the latest message.
 */
export function Thread({
  messages,
  renderMessage,
  intro,
  footer,
  composer,
  pendingCount = 0,
  conversationKey,
  focusedId,
  keyOf,
  topRoom = 0,
}: ThreadProps) {
  const colors = useColors();
  const t = useMessages().thread;

  // What decides the room the messages have: the thread's height, the composer's, the messages'.
  const sizes = useRef({ thread: 0, composer: 0, content: 0 });
  const freeSpace = useSharedValue(0);
  const updateFreeSpace = () => {
    const { thread, composer: composerHeight, content } = sizes.current;
    freeSpace.value = Math.max(0, thread - composerHeight - content);
  };

  // The keyboard's height as it opens; the part the free space takes, and the rest, which moves
  // the thread up.
  const { height } = useReanimatedKeyboardAnimation();
  const keyboardHeight = useDerivedValue(() => Math.max(0, -height.value));
  const shrink = useDerivedValue(() => Math.min(keyboardHeight.value, freeSpace.value));
  const threadStyle = useAnimatedStyle(() => ({
    paddingBottom: shrink.value,
    transform: [{ translateY: -(keyboardHeight.value - shrink.value) }],
  }));

  const list = useRef<ComponentRef<typeof FlatList<ArtemisUIMessage>>>(null);
  // Where the list is, from its own measures: a growing content or a shrinking view moves the end
  // without a scroll event, so the arrow is decided from all three, not from the last event alone.
  const [atBottom, setAtBottom] = useState(true);
  // Where the composer begins: the button back to the end stands just above it, over its fade.
  const [composerHeight, setComposerHeight] = useState(0);
  const measures = useRef({ offset: 0, content: 0, visible: 0 });
  const updateAtBottom = () => {
    const { offset, content, visible } = measures.current;
    setAtBottom(content - visible - offset <= AT_BOTTOM_PX);
  };
  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    measures.current = {
      offset: contentOffset.y,
      content: contentSize.height,
      visible: layoutMeasurement.height,
    };
    updateAtBottom();
  };

  // A conversation opens at its latest message, and follows it while it grows, until dragged.
  const pinnedToEnd = useRef(true);
  useEffect(() => {
    pinnedToEnd.current = true;
  }, [conversationKey]);
  // A new message of the person (sent, waiting, or the answer it gets) brings the thread to its end.
  const count = messages.length + pendingCount;
  const lastCount = useRef(count);
  useEffect(() => {
    if (count > lastCount.current) {
      pinnedToEnd.current = true;
      list.current?.scrollToEnd({ animated: true });
    }
    lastCount.current = count;
  }, [count]);
  // The message being edited comes into view, above the composer.
  useEffect(() => {
    if (!focusedId) return;
    const index = messages.findIndex((message) => message.id === focusedId);
    if (index < 0) return;
    pinnedToEnd.current = false;
    list.current?.scrollToIndex({ index, viewPosition: 0.2, animated: true });
  }, [focusedId, messages]);

  return (
    <View
      style={styles.clip}
      onLayout={(event) => {
        sizes.current.thread = event.nativeEvent.layout.height;
        updateFreeSpace();
      }}
    >
      <Animated.View style={[styles.fill, { backgroundColor: colors.background }, threadStyle]}>
        <View style={styles.fill}>
          {messages.length === 0 ? (
            intro
          ) : (
            <FlatList
              ref={list}
              data={messages}
              keyExtractor={keyOf}
              renderItem={({ item, index }) => renderMessage(item, index)}
              ListHeaderComponent={<View style={{ height: topRoom }} />}
              ListFooterComponent={
                <View style={styles.footer}>
                  {footer}
                  <View style={{ height: BOTTOM_ROOM }} />
                </View>
              }
              style={styles.fill}
              contentContainerStyle={styles.content}
              keyboardShouldPersistTaps="handled"
              onScroll={onScroll}
              onLayout={(event) => {
                measures.current.visible = event.nativeEvent.layout.height;
                updateAtBottom();
              }}
              scrollEventThrottle={64}
              onScrollBeginDrag={() => {
                pinnedToEnd.current = false;
              }}
              onContentSizeChange={(_width, contentHeight) => {
                sizes.current.content = contentHeight;
                updateFreeSpace();
                measures.current.content = contentHeight;
                if (pinnedToEnd.current) {
                  list.current?.scrollToEnd({ animated: false });
                  // Pinned, it is at the end now: the offset follows the content.
                  measures.current.offset = Math.max(0, contentHeight - measures.current.visible);
                }
                updateAtBottom();
              }}
              // A message far above isn't laid out yet: go near it, then again once it is.
              onScrollToIndexFailed={({ index, averageItemLength }) => {
                list.current?.scrollToOffset({
                  offset: index * averageItemLength,
                  animated: false,
                });
                setTimeout(
                  () => list.current?.scrollToIndex({ index, viewPosition: 0.2, animated: true }),
                  120,
                );
              }}
            />
          )}
        </View>
        <View
          onLayout={(event) => {
            sizes.current.composer = event.nativeEvent.layout.height;
            setComposerHeight(event.nativeEvent.layout.height);
            updateFreeSpace();
          }}
        >
          {composer}
        </View>
        {/* After the composer: drawn over the fade it lays on the messages. */}
        {atBottom || messages.length === 0 ? null : (
          <View
            style={[styles.jumpLayer, { bottom: composerHeight + JUMP_GAP }]}
            pointerEvents="box-none"
          >
            <Pressable
              onPress={() => {
                pinnedToEnd.current = true;
                list.current?.scrollToEnd({ animated: true });
              }}
              accessibilityRole="button"
              accessibilityLabel={t.jumpToLatest}
              style={[
                styles.jump,
                { backgroundColor: colors.surfaceStrong, borderColor: colors.border },
              ]}
            >
              <CaretDownIcon size={20} color={colors.text} />
            </Pressable>
          </View>
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { flex: 1, overflow: 'hidden' },
  fill: { flex: 1 },
  // The room at the sides and between the messages; the top and bottom rooms are the list's spacers.
  content: { paddingHorizontal: 16, gap: 16 },
  footer: { gap: 8 },
  jumpLayer: { position: 'absolute', start: 0, end: 0, alignItems: 'center' },
  jump: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 2,
  },
});
