import { StyleSheet } from 'react-native';
import { Text } from './text';

/** The word over a group of rows. */
export function GroupTitle({ children }: { children: string }) {
  return (
    <Text variant="subtitle" accessibilityRole="header" style={styles.title}>
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({ title: { paddingHorizontal: 8, paddingBottom: 8 } });
