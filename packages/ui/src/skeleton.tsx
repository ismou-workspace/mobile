import { useSharedMessages } from '@ismou-workspace/translations/react';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { colors, radii } from './tokens';
import { useLate } from './use-late';

/** The shape of rows that are coming; nothing for the first 150 ms. */
export function Skeleton({ rows = 6 }: { rows?: number }) {
  const t = useSharedMessages().common;
  const late = useLate();
  const faded = useSharedValue(1);
  useEffect(() => {
    faded.value = withRepeat(withTiming(0.5, { duration: 700 }), -1, true);
  }, [faded]);
  const pulse = useAnimatedStyle(() => ({ opacity: faded.value }));
  if (!late) return null;
  return (
    <Animated.View style={[styles.box, pulse]} accessible accessibilityLabel={t.loading}>
      {Array.from({ length: rows }, (_, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: identical shapes
        <View key={index} style={styles.row}>
          <View style={styles.media} />
          <View style={styles.lines}>
            <View style={[styles.line, styles.first]} />
            <View style={[styles.line, styles.second]} />
          </View>
        </View>
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  box: { paddingHorizontal: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, height: 64 },
  media: { width: 44, height: 44, borderRadius: radii.image, backgroundColor: colors.mistDeep },
  lines: { flex: 1, gap: 8 },
  line: { height: 12, borderRadius: 6, backgroundColor: colors.mistDeep },
  first: { width: '60%' },
  second: { width: '40%' },
});
