import { useSharedMessages } from '@ismou-workspace/translations/react';
import { XIcon } from 'phosphor-react-native';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import {
  FlatList,
  Image,
  Linking,
  Modal,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { Text } from './text';
import { colors } from './tokens';

/** A picture the viewer shows: its source (with the headers it needs), what it is, its page. */
export interface ViewerPicture {
  source: { uri: string; headers?: Record<string, string> };
  title?: string;
  /** Where it comes from (a site's name). */
  caption?: string;
  /** The page it was found on. */
  pageUrl?: string;
}

const OPEN_MS = 240;
const CLOSE_MS = 200;
/** How far down a drag goes, or how fast it flicks, to close the viewer. */
const CLOSE_DISTANCE = 120;
const CLOSE_VELOCITY = 900;

type Opened = { pictures: readonly ViewerPicture[]; index: number } | null;

let opened: Opened = null;
const listeners = new Set<() => void>();

function setOpened(next: Opened): void {
  opened = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Opens pictures full screen, on the one at `index`. */
export function openImageViewer(pictures: readonly ViewerPicture[], index = 0): void {
  if (pictures.length > 0) setOpened({ pictures, index });
}

/**
 * The full-screen viewer, mounted once at the root of the app (never inside a message's
 * gestures): a pager swiping sideways, each picture with its title, its source and its page. It
 * opens and closes with a scale and a fade; dragged down far enough, it closes.
 */
export function ImageViewerHost() {
  const shared = useSharedMessages();
  const current = useSyncExternalStore(subscribe, () => opened);
  const { width, height } = useWindowDimensions();
  const [page, setPage] = useState(0);
  // Shown while its closing animation runs too.
  const [mounted, setMounted] = useState(false);
  // 0 closed, 1 open: the scale, the fade and the backdrop.
  const entrance = useSharedValue(0);
  const dragY = useSharedValue(0);

  useEffect(() => {
    if (!current) return;
    setPage(current.index);
    setMounted(true);
    dragY.value = 0;
    entrance.value = withTiming(1, { duration: OPEN_MS });
  }, [current, dragY, entrance]);

  const finish = useCallback(() => {
    setMounted(false);
    setOpened(null);
  }, []);

  const dismiss = () => {
    entrance.value = withTiming(0, { duration: CLOSE_MS }, (done) => {
      if (done) scheduleOnRN(finish);
    });
  };

  const pan = Gesture.Pan()
    .activeOffsetY(10)
    .failOffsetY(-10)
    .failOffsetX([-16, 16])
    .onUpdate((event) => {
      dragY.value = Math.max(0, event.translationY);
    })
    .onEnd((event) => {
      if (event.translationY > CLOSE_DISTANCE || event.velocityY > CLOSE_VELOCITY) {
        dragY.value = withTiming(height, { duration: CLOSE_MS });
        entrance.value = withTiming(0, { duration: CLOSE_MS }, (done) => {
          if (done) scheduleOnRN(finish);
        });
      } else {
        dragY.value = withSpring(0, { damping: 20, stiffness: 220 });
      }
    });

  const backdropStyle = useAnimatedStyle(() => {
    const progress = Math.min(1, dragY.value / height);
    return { opacity: 0.95 * entrance.value * (1 - 0.6 * progress) };
  });
  const contentStyle = useAnimatedStyle(() => {
    const progress = Math.min(1, dragY.value / height);
    return {
      opacity: entrance.value,
      transform: [
        { translateY: dragY.value },
        { scale: (0.9 + 0.1 * entrance.value) * (1 - 0.15 * progress) },
      ],
    };
  });

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={dismiss}
    >
      <GestureHandlerRootView style={styles.fill}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, backdropStyle]} />
        <GestureDetector gesture={pan}>
          <Animated.View style={[styles.fill, contentStyle]}>
            <SafeAreaView edges={['top', 'bottom']} style={styles.fill}>
              {current ? (
                <>
                  <View style={styles.header}>
                    <Text style={styles.counter}>{`${page + 1} / ${current.pictures.length}`}</Text>
                    <Pressable
                      onPress={dismiss}
                      accessibilityRole="button"
                      accessibilityLabel={shared.common.close}
                      hitSlop={16}
                      style={styles.close}
                    >
                      <XIcon size={24} color={colors.white} />
                    </Pressable>
                  </View>
                  <FlatList
                    key={current.index}
                    data={current.pictures}
                    horizontal
                    pagingEnabled
                    initialScrollIndex={current.index}
                    getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
                    keyExtractor={(picture, index) => `${picture.source.uri}-${index}`}
                    showsHorizontalScrollIndicator={false}
                    onMomentumScrollEnd={(event) =>
                      setPage(Math.round(event.nativeEvent.contentOffset.x / width))
                    }
                    renderItem={({ item }) => (
                      <ViewerPage
                        picture={item}
                        width={width}
                        height={height}
                        openPage={shared.common.open}
                      />
                    )}
                  />
                </>
              ) : null}
            </SafeAreaView>
          </Animated.View>
        </GestureDetector>
      </GestureHandlerRootView>
    </Modal>
  );
}

/** A picture of the viewer, its title, source and page under it. */
function ViewerPage({
  picture,
  width,
  height,
  openPage,
}: {
  picture: ViewerPicture;
  width: number;
  height: number;
  openPage: string;
}) {
  const { pageUrl } = picture;
  return (
    <View style={{ width, justifyContent: 'center' }}>
      <Image
        source={picture.source}
        resizeMode="contain"
        style={{ width, height: height * 0.7 }}
        accessibilityLabel={picture.title}
      />
      <View style={styles.details}>
        {picture.title ? <Text style={styles.title}>{picture.title}</Text> : null}
        {picture.caption ? <Text style={styles.caption}>{picture.caption}</Text> : null}
        {pageUrl ? (
          <Pressable onPress={() => void Linking.openURL(pageUrl)} accessibilityRole="link">
            <Text style={styles.link}>{openPage}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  backdrop: { backgroundColor: colors.ink },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  counter: { color: colors.white, fontSize: 14 },
  close: { padding: 4 },
  details: { paddingHorizontal: 16, paddingTop: 12, gap: 6 },
  title: { color: colors.white, fontSize: 16, fontWeight: '600' },
  caption: { color: colors.track, fontSize: 13 },
  link: { color: colors.white, fontSize: 14, textDecorationLine: 'underline' },
});
