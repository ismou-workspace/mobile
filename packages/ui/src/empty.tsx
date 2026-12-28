import { StyleSheet, View } from 'react-native';
import { Button } from './button';
import { Text } from './text';

/** Nothing yet: what will come here, and how. */
export function Empty({
  title,
  text,
  action,
}: {
  title: string;
  text?: string;
  action?: { label: string; onPress: () => void };
}) {
  return (
    <View style={styles.box}>
      <Text variant="title" style={styles.center}>
        {title}
      </Text>
      {text ? <Text style={styles.center}>{text}</Text> : null}
      {action ? <Button {...action} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', gap: 16, paddingHorizontal: 28, paddingVertical: 56 },
  center: { textAlign: 'center' },
});
