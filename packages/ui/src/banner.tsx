import { StyleSheet, View } from 'react-native';
import { Button } from './button';
import { Text } from './text';
import { useColors } from './theme';

/**
 * A message above a screen's content, for what the person should know and may act on: a sync
 * that failed, a sign-in that ended. `danger` is red-edged; `info` is quiet. `action` is its one
 * remedy.
 */
export function Banner({
  tone = 'info',
  title,
  message,
  action,
}: {
  tone?: 'info' | 'danger';
  title?: string;
  message: string;
  action?: { label: string; onPress: () => void; busy?: boolean };
}) {
  const colors = useColors();
  return (
    <View
      accessibilityRole="alert"
      style={[
        styles.banner,
        {
          backgroundColor: colors.surface,
          borderColor: tone === 'danger' ? colors.danger : colors.border,
        },
      ]}
    >
      {title ? <Text style={styles.title}>{title}</Text> : null}
      <Text style={[styles.message, { color: colors.muted }]}>{message}</Text>
      {action ? (
        <View style={styles.action}>
          <Button
            label={action.label}
            onPress={action.onPress}
            busy={action.busy}
            tone={tone === 'danger' ? 'primary' : 'secondary'}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { borderWidth: 1, borderRadius: 16, padding: 16, gap: 6 },
  title: { fontSize: 15, fontWeight: '600' },
  message: { fontSize: 14, lineHeight: 20 },
  action: { marginTop: 8 },
});
