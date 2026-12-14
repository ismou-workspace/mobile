import { ActivityIndicator, StyleSheet, ToastAndroid, View } from 'react-native';
import { Button } from './button';
import { Text } from './text';
import { useColors } from './theme';

/** Tells the person something briefly, over whatever is on screen (a failure, a save). */
export function notify(message: string): void {
  ToastAndroid.show(message, ToastAndroid.SHORT);
}

/** A screen still loading: a spinner in its middle. */
export function Loading({ label }: { label?: string }) {
  const colors = useColors();
  return (
    <View style={styles.center} accessibilityLabel={label}>
      <ActivityIndicator color={colors.accent} />
    </View>
  );
}

/** A screen with nothing to show, or that failed: a title, what it means, what to do about it. */
export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: { label: string; onPress: () => void };
}) {
  const colors = useColors();
  return (
    <View style={[styles.center, styles.padded]}>
      <Text style={styles.title}>{title}</Text>
      {description ? (
        <Text style={[styles.description, { color: colors.muted }]}>{description}</Text>
      ) : null}
      {action ? (
        <View style={styles.action}>
          <Button label={action.label} onPress={action.onPress} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  padded: { padding: 24 },
  title: { fontSize: 20, fontWeight: '600', textAlign: 'center' },
  description: { fontSize: 14, textAlign: 'center' },
  action: { alignSelf: 'stretch', marginTop: 8 },
});
