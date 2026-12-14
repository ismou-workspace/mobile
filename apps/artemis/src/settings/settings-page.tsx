import { Text, useColors } from '@ismou-workspace/mobile-ui';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';

/** A page of the settings: its sections one under the other, scrolling above the keyboard. */
export function SettingsPage({ children }: { children: ReactNode }) {
  const colors = useColors();
  return (
    <KeyboardAwareScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.page}
      keyboardShouldPersistTaps="handled"
      bottomOffset={16}
    >
      {children}
    </KeyboardAwareScrollView>
  );
}

/** A page of the settings with nothing to type in. */
export function SettingsList({ children }: { children: ReactNode }) {
  const colors = useColors();
  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={styles.page}>
      {children}
    </ScrollView>
  );
}

/** A section of a settings page: its title, what it is about, then what it holds. */
export function SettingsSection({
  title,
  description,
  danger = false,
  children,
}: {
  title: string;
  description?: string;
  danger?: boolean;
  children: ReactNode;
}) {
  const colors = useColors();
  return (
    <View style={styles.section}>
      <View style={styles.heading}>
        <Text style={[styles.title, { color: danger ? colors.danger : colors.muted }]}>
          {title}
        </Text>
        {description ? (
          <Text style={[styles.description, { color: colors.muted }]}>{description}</Text>
        ) : null}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, gap: 24, paddingBottom: 32 },
  section: { gap: 10 },
  heading: { gap: 4 },
  title: { fontSize: 12, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },
  description: { fontSize: 13 },
});
