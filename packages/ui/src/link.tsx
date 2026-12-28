import { Pressable, StyleSheet } from 'react-native';
import { Text } from './text';
import { TOUCH } from './tokens';

/** An underlined sentence that acts or leads away. */
export function Link({
  label,
  onPress,
  color,
  center = false,
}: {
  label: string;
  onPress: () => void;
  color?: string;
  center?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="link"
      style={[styles.link, center && styles.center]}
    >
      <Text style={[styles.text, color ? { color } : null]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  link: { minHeight: TOUCH, justifyContent: 'center', alignSelf: 'flex-start' },
  center: { alignSelf: 'center' },
  text: { textDecorationLine: 'underline' },
});
