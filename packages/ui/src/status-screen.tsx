import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from './text';
import { useColors } from './theme';

/** What a status screen says: a mark, a title, what it means, and a spinner while something is on its way. */
export function StatusBody({
  mark,
  title,
  description,
  loading = false,
}: {
  mark?: ReactNode;
  title?: string;
  description?: string;
  loading?: boolean;
}) {
  const colors = useColors();
  return (
    <View style={styles.body}>
      {mark}
      {title ? (
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
      ) : null}
      {description ? (
        <Text style={[styles.description, { color: colors.muted }]}>{description}</Text>
      ) : null}
      {loading ? <ActivityIndicator color={colors.accent} /> : null}
    </View>
  );
}

/**
 * A whole screen that says one thing: a mark (the app's icon), a title, what it means, and what
 * to do about it (`children`: buttons, fields) at the bottom. The sign-in gates, the loading
 * screen and the error screen are all this. With text fields, use `KeyboardStatusScreen`
 * (`@ismou-workspace/mobile-ui/keyboard`), which keeps them in view above the keyboard.
 */
export function StatusScreen({
  mark,
  title,
  description,
  loading = false,
  children,
}: {
  mark?: ReactNode;
  title?: string;
  description?: string;
  /** A spinner under the text: something is on its way. */
  loading?: boolean;
  /** The actions, across the bottom. */
  children?: ReactNode;
}) {
  const colors = useColors();
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <StatusBody mark={mark} title={title} description={description} loading={loading} />
      {children ? <View style={styles.footer}>{children}</View> : null}
    </SafeAreaView>
  );
}

export const statusScreenStyles = StyleSheet.create({
  screen: { flex: 1 },
  footer: { padding: 24, gap: 12 },
});

const styles = StyleSheet.create({
  ...statusScreenStyles,
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24 },
  title: { fontSize: 22, fontWeight: '600', textAlign: 'center' },
  description: { fontSize: 15, lineHeight: 22, textAlign: 'center', maxWidth: 360 },
});
