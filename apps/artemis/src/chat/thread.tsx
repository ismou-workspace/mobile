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

export interface ThreadProps {
  messages: readonly ArtemisUIMessage[];
  renderMessage: (message: ArtemisUIMessage, index: number) => ReactElement;
  /** Shown instead of the messages while there are none. */
  intro: ReactNode;
  /** Under the messages. */
  footer?: ReactNode;
  composer: ReactNode;
  /** Changes when the conversation does: it opens at its end again. */
  conversationKey: string;
  /** A message to bring into view (the one being edited). */
  focusedId?: string;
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
  conversationKey,
  focusedId,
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
  const [atBottom, setAtBottom] = useState(true);
  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    setAtBottom(contentSize.height - layoutMeasurement.height - contentOffset.y <= AT_BOTTOM_PX);
  };

  // A conversation opens at its latest message, and follows it while it grows, until dragged.
  const pinnedToEnd = useRef(true);
  useEffect(() => {
    pinnedToEnd.current = true;
  }, [conversationKey]);
  // A new message of the person (sent, or the answer it gets) brings the thread to its end.
  const count = messages.length;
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
              keyExtractor={(message) => message.id}
              renderItem={({ item, index }) => renderMessage(item, index)}
              ListFooterComponent={footer ? <View style={styles.footer}>{footer}</View> : undefined}
              style={styles.fill}
              contentContainerStyle={styles.content}
              keyboardShouldPersistTaps="handled"
              onScroll={onScroll}
              scrollEventThrottle={64}
              onScrollBeginDrag={() => {
                pinnedToEnd.current = false;
              }}
              onContentSizeChange={(_width, contentHeight) => {
                sizes.current.content = contentHeight;
                updateFreeSpace();
                if (pinnedToEnd.current) list.current?.scrollToEnd({ animated: false });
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
          {atBottom || messages.length === 0 ? null : (
            <View style={styles.jumpLayer} pointerEvents="box-none">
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
        </View>
        <View
          onLayout={(event) => {
            sizes.current.composer = event.nativeEvent.layout.height;
            updateFreeSpace();
          }}
        >
          {composer}
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { flex: 1, overflow: 'hidden' },
  fill: { flex: 1 },
  content: { padding: 16, gap: 16 },
  footer: { gap: 8 },
  jumpLayer: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingBottom: 12,
  },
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
