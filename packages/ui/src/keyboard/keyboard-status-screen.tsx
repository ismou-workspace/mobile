import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { KeyboardAvoidingView, useKeyboardState } from 'react-native-keyboard-controller';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBody, statusScreenStyles } from '../status-screen';
import { useColors } from '../theme';

/**
 * `StatusScreen` for a screen with text fields. The whole screen rises with the keyboard, frame by frame
 * (`KeyboardAvoidingView` from `react-native-keyboard-controller`; the app wraps its screens in its
 * `KeyboardProvider`): the mark and text give up their room, so the fields and the buttons under them stay
 * fully in view. Only when even that is too little (a long form) does it scroll.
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
  const insets = useSafeAreaInsets();
  const open = useKeyboardState((state) => state.isVisible);
  return (
    <SafeAreaView
      edges={['top']}
      style={[statusScreenStyles.screen, { backgroundColor: colors.background }]}
    >
      <KeyboardAvoidingView behavior="padding" style={statusScreenStyles.screen}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <StatusBody mark={mark} title={title} description={description} loading={loading} />
          {children ? (
            // The keyboard covers the system bar's room: the bottom inset only counts while it is closed.
            <View
              style={[statusScreenStyles.footer, { paddingBottom: open ? 16 : 24 + insets.bottom }]}
            >
              {children}
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // The body (flex: 1) takes what the footer leaves: it shrinks with the keyboard instead of pushing the footer out.
  content: { flexGrow: 1 },
});
