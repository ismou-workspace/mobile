import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useTint } from './app-tint';
import { clamp } from './clamp';
import { colors } from './tokens';
import { useLate } from './use-late';

/** Something on its way: a bar when how far is known (0 to 1), a ring else. */
export function Progress({ value, label }: { value?: number; label: string }) {
  const app = useTint();
  const late = useLate();
  if (!late) return null;
  if (value === undefined) {
    return <ActivityIndicator size="large" color={app.base} accessibilityLabel={label} />;
  }
  const now = Math.round(clamp(value, 0, 1) * 100);
  return (
    <View
      style={styles.track}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now }}
    >
      <View style={[styles.done, { width: `${now}%`, backgroundColor: app.base }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 8, borderRadius: 4, backgroundColor: colors.track, overflow: 'hidden' },
  done: { height: 8, borderRadius: 4 },
});
