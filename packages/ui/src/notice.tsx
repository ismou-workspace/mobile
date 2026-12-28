import { StyleSheet, View } from 'react-native';
import { Link } from './link';
import { Text } from './text';
import { colors, radii, type TintName, tint } from './tokens';

/**
 * A lasting situation at the top of its page: it leaves when it is solved, not when closed. Its
 * action is a link under the text.
 */
export function Notice({
  tone,
  title,
  text,
  action,
}: {
  tone?: TintName;
  title?: string;
  text?: string;
  action?: { label: string; onPress: () => void };
}) {
  const ink = tone ? tint(tone).ink : colors.ink;
  return (
    <View
      style={[styles.notice, { backgroundColor: tone ? tint(tone).soft : colors.mist }]}
      accessibilityLiveRegion="polite"
    >
      {title ? <Text style={[styles.title, { color: ink }]}>{title}</Text> : null}
      {text ? <Text style={{ color: ink }}>{text}</Text> : null}
      {action ? <Link {...action} color={ink} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  notice: { marginHorizontal: 8, marginBottom: 8, padding: 16, borderRadius: radii.box, gap: 4 },
  title: { fontWeight: '600' },
});
