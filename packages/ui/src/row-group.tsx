import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { GroupTitle } from './group-title';

/** Rows that belong together, under their word. */
export function RowGroup({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <View style={styles.group}>
      {title ? <GroupTitle>{title}</GroupTitle> : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({ group: { paddingBottom: 16 } });
