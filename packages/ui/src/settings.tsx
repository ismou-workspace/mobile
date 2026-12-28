import type { ReactNode } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { RowGroup } from './row-group';

/** A page of settings, scrolling. */
export function Settings({ children }: { children: ReactNode }) {
  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );
}

/** Settings that go together. */
export function SettingGroup({ label, children }: { label?: string; children: ReactNode }) {
  return <RowGroup title={label}>{children}</RowGroup>;
}

const styles = StyleSheet.create({ content: { paddingHorizontal: 8, paddingBottom: 28 } });
