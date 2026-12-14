import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { SectionHeader } from './section-header';
import { Text } from './text';
import { useColors } from './theme';

/**
 * A titled group of rows or fields, with a footer note under them (what the group does, what it
 * keeps). The title and the note line up with the rows' own inset.
 */
export function FormSection({
  title,
  footer,
  children,
}: {
  title: string;
  footer?: string;
  children: ReactNode;
}) {
  const colors = useColors();
  return (
    <View style={styles.section}>
      <SectionHeader label={title} />
      <View style={styles.items}>{children}</View>
      {footer ? <Text style={[styles.footer, { color: colors.muted }]}>{footer}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 8 },
  items: { gap: 8 },
  footer: { fontSize: 13, paddingHorizontal: 12 },
});
