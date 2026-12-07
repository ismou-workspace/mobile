import { signIn } from '@ismou-workspace/mobile-account';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useIsmouApp } from '../app/context';
import { Button } from '../components/button';
import { Alert } from '../components/feedback';
import { Input } from '../components/input';
import { AppMark } from '../components/marks';
import { Text } from '../components/text';
import { messages } from '../i18n';
import { Globe, WarningCircle } from '../icons';
import { Canvas } from '../layout/canvas';
import { gutter, radius, space, useTheme } from '../theme/theme';

type Failure = { code?: string; message?: string };

/** Signs the device in, for every Ismou app at once: the app's mark, the address of its Ismou. */
export function SignInScreen() {
  const { app } = useIsmouApp();
  const { ink } = useTheme();
  const insets = useSafeAreaInsets();
  const [server, setServer] = useState('');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string>();

  const submit = () => {
    if (!server.trim() || busy) return;
    setBusy(true);
    setFailure(undefined);
    signIn(server.trim())
      .catch((error: Failure) => {
        if (error.code !== 'CANCELLED') setFailure(error.message ?? messages.failed);
      })
      .finally(() => setBusy(false));
  };

  return (
    <Canvas>
      <KeyboardAvoidingView behavior="padding" style={styles.fill}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.content,
            { paddingTop: insets.top + space.xl, paddingBottom: insets.bottom + space.lg },
          ]}
        >
          <View style={[styles.card, { backgroundColor: ink.panel }]}>
            <AppMark app={app} size={64} />
            <View style={styles.text}>
              <Text variant="display" align="center">
                {messages.signIn.title}
              </Text>
              <Text variant="body" tone="muted" align="center">
                {messages.signIn.description}
              </Text>
            </View>
            <View style={styles.form}>
              <Input
                icon={Globe}
                placeholder="ismou.example.org"
                accessibilityLabel={messages.signIn.server}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                returnKeyType="go"
                value={server}
                onChangeText={setServer}
                onSubmitEditing={submit}
              />
              <Button
                label={messages.signIn.submit}
                disabled={!server.trim()}
                loading={busy}
                block
                onPress={submit}
              />
              {failure ? <Alert tone="danger" icon={WarningCircle} title={failure} /> : null}
            </View>
          </View>
          <Text variant="small" tone="muted" align="center" style={styles.footnote}>
            {messages.signIn.footnote}
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </Canvas>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: gutter, gap: space.md },
  card: {
    alignItems: 'center',
    gap: space.lg,
    paddingHorizontal: space.lg,
    paddingVertical: space.xl,
    borderRadius: radius['2xl'],
  },
  text: { gap: space.sm },
  form: { alignSelf: 'stretch', gap: 12 },
  footnote: { paddingHorizontal: space.lg },
});
