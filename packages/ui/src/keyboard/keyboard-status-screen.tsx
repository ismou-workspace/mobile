import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBody, statusScreenStyles } from '../status-screen';
import { useColors } from '../theme';

/**
 * `StatusScreen` for a screen with text fields: the screen scrolls, and the field being typed in stays
 * above the keyboard (the app wraps its screens in `KeyboardProvider` from `react-native-keyboard-controller`).
 */
export function KeyboardStatusScreen({
  mark,
  title,
  description,
  loading = false,
  children,
}: {
  mark?: ReactNode;
  title?: string;
  description?: string;
  loading?: boolean;
  /** The fields and actions, across the bottom. */
  children?: ReactNode;
}) {
  const colors = useColors();
  return (
    <SafeAreaView style={[statusScreenStyles.screen, { backgroundColor: colors.background }]}>
      <KeyboardAwareScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        bottomOffset={24}
      >
        <StatusBody mark={mark} title={title} description={description} loading={loading} />
        {children ? <View style={statusScreenStyles.footer}>{children}</View> : null}
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1 },
});
