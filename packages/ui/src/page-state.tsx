import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from './button';
import { Link } from './link';
import { Text } from './text';
import { colors } from './tokens';

export interface PageAction {
  label: string;
  onPress: () => void;
  busy?: boolean;
}

/**
 * A whole screen that says one thing: a mark, a sentence, what to do, one main button at the
 * bottom. Its fields stay above the keyboard.
 */
export function PageState({
  mark,
  title,
  text,
  action,
  secondary,
  children,
}: {
  mark?: ReactNode;
  title?: string;
  text?: string;
  action?: PageAction;
  secondary?: PageAction;
  /** Fields, under the sentence. */
  children?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView
      behavior="padding"
      style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom }]}
    >
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.body} accessibilityLiveRegion="polite">
          {mark}
          {title ? (
            <Text variant="title" accessibilityRole="header" style={styles.center}>
              {title}
            </Text>
          ) : null}
          {text ? <Text style={styles.center}>{text}</Text> : null}
        </View>
        {children}
      </ScrollView>
      {action || secondary ? (
        <View style={styles.foot}>
          {action ? <Button size="tall" wide {...action} /> : null}
          {secondary ? <Link center {...secondary} /> : null}
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  content: { flexGrow: 1, justifyContent: 'center', padding: 28, gap: 28 },
  body: { alignItems: 'center', gap: 16 },
  center: { textAlign: 'center' },
  foot: { padding: 16, gap: 8 },
});
