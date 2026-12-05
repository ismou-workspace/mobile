import { type IsmouAccount, signIn, signOut } from '@ismou-workspace/mobile-account';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { AccountAvatar } from './avatar';
import { Body, Button, Card, ErrorText, Field, Stack, Title } from './controls';
import { messages } from './i18n';

type Failure = { code?: string; message?: string };

/** Signs the device in, for every Ismou app at once. */
export function SignInForm({ title }: { title?: string }) {
  const [server, setServer] = useState('');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string>();

  const submit = () => {
    setBusy(true);
    setFailure(undefined);
    signIn(server.trim())
      .catch((error: Failure) => {
        if (error.code !== 'CANCELLED') setFailure(error.message ?? messages.failed);
      })
      .finally(() => setBusy(false));
  };

  return (
    <Stack gap={16}>
      <Title>{title ?? messages.signIn.title}</Title>
      <Body muted>{messages.signIn.description}</Body>
      <Field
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
        title={messages.signIn.submit}
        disabled={!server.trim()}
        busy={busy}
        onPress={submit}
      />
      {failure ? <ErrorText>{failure}</ErrorText> : null}
    </Stack>
  );
}

/** Who the device is signed in as, and signing out. */
export function AccountCard({ account }: { account: IsmouAccount }) {
  const confirm = () =>
    Alert.alert(messages.account.signOutTitle, messages.account.signOutDescription, [
      { text: messages.account.cancel, style: 'cancel' },
      {
        text: messages.account.signOut,
        style: 'destructive',
        onPress: () => void signOut().catch(() => undefined),
      },
    ]);
  return (
    <Card>
      <View style={styles.identity}>
        <AccountAvatar account={account} size={56} />
        <View style={styles.names}>
          <Body>{account.displayName}</Body>
          <Body muted>{account.name}</Body>
        </View>
      </View>
      <Body muted>{account.server}</Body>
      <Button title={messages.account.signOut} variant="danger" onPress={confirm} />
    </Card>
  );
}

const styles = StyleSheet.create({
  identity: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  names: { flex: 1 },
});
