import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTint } from './app-tint';
import { colors } from './tokens';

/**
 * The frame of a page: the app's light at the top of its ground, the words or the head, the
 * account's photo, the content, and the bar riding on the keyboard.
 */
export function AppPage({
  words,
  head,
  account,
  bar,
  plain = false,
  children,
}: {
  words?: ReactNode;
  head?: ReactNode;
  account?: ReactNode;
  bar?: ReactNode;
  /** White, no light. */
  plain?: boolean;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const app = useTint();
  return (
    <View style={styles.page}>
      {plain ? null : <LinearGradient colors={[app.soft, colors.white]} style={styles.light} />}
      <KeyboardAvoidingView
        behavior="padding"
        style={[styles.frame, { paddingTop: insets.top, paddingBottom: insets.bottom }]}
      >
        {words || account ? (
          <View style={styles.top}>
            <View style={styles.words}>{words}</View>
            {account ? <View style={styles.account}>{account}</View> : null}
          </View>
        ) : null}
        {head}
        <View style={styles.content}>{children}</View>
        {bar}
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.white },
  light: { position: 'absolute', top: 0, left: 0, right: 0, height: 320 },
  frame: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', minHeight: 56 },
  words: { flex: 1 },
  account: { paddingRight: 8 },
  content: { flex: 1 },
});
