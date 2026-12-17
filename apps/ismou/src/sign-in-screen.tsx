import { codeOf } from '@ismou-workspace/mobile-account';
import { forgetRequest, returnToApp, signIn } from '@ismou-workspace/mobile-authenticator';
import { AppIcon, Banner, Button, Field, Text, useColors } from '@ismou-workspace/mobile-ui';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useMessages } from './translations';

/** `ismou.example.org`, `https://ismou.example.org:8443`: a host, maybe a scheme, a port, a path. */
const ADDRESS = /^(https?:\/\/)?[^\s/:?#]+(:\d+)?(\/\S*)?$/i;

/**
 * Where the person types the address of their Ismou and signs in: the core's page opens in the
 * browser, and the account it gives becomes the one of every Ismou app on the phone. The sign-in
 * grants the permission the app asked for (`scope`) too. Once signed in, the app that sent the
 * person here is brought back (`returnTo`).
 */
export function SignInScreen({
  returnTo,
  scope,
}: {
  returnTo: string | null;
  scope: string | null;
}) {
  const colors = useColors();
  const t = useMessages();
  const [address, setAddress] = useState('');
  const [error, setError] = useState<string>();
  const [failure, setFailure] = useState<string>();
  const [busy, setBusy] = useState(false);
  const appName = returnTo ? t.ismou.apps[returnTo] : undefined;

  const submit = async () => {
    const trimmed = address.trim();
    setFailure(undefined);
    if (!trimmed) return setError(t.signIn.emptyAddress);
    if (!ADDRESS.test(trimmed)) return setError(t.signIn.invalidAddress);
    setError(undefined);
    setBusy(true);
    try {
      await signIn(trimmed, scope);
      // The account is there, with the permission: the request is over, and the app that asked is
      // brought back, if one did.
      await forgetRequest().catch(() => undefined);
      if (returnTo) await returnToApp(returnTo).catch(() => undefined);
    } catch (cause) {
      if (codeOf(cause) !== 'CANCELLED') {
        const reason = cause instanceof Error ? cause.message : '';
        setFailure(reason ? t.signIn.failed(reason) : t.signIn.failedUnknown);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.heading}>
          <AppIcon brand="core" size={96} label={t.ismou.name} />
          <Text accessibilityRole="header" style={styles.title}>
            {t.signIn.title}
          </Text>
          <Text style={[styles.description, { color: colors.muted }]}>{t.signIn.description}</Text>
        </View>
        <View style={styles.form}>
          <Field
            label={t.signIn.addressLabel}
            hint={t.signIn.addressHint}
            error={error}
            value={address}
            onChangeText={(text) => {
              setAddress(text);
              setError(undefined);
            }}
            placeholder={t.signIn.addressPlaceholder}
            keyboardType="url"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="url"
            returnKeyType="go"
            onSubmitEditing={() => void submit()}
            editable={!busy}
          />
          {failure ? <Banner tone="danger" message={failure} /> : null}
          {appName ? (
            <Text style={[styles.hint, { color: colors.muted }]}>{t.signIn.returnTo(appName)}</Text>
          ) : null}
        </View>
      </ScrollView>
      <View style={styles.footer}>
        <Button label={t.signIn.action} onPress={() => void submit()} busy={busy} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { flexGrow: 1, justifyContent: 'center', padding: 24, gap: 32 },
  heading: { alignItems: 'center', gap: 14 },
  title: { fontSize: 24, fontWeight: '600', textAlign: 'center' },
  description: { fontSize: 15, lineHeight: 22, textAlign: 'center' },
  form: { gap: 16 },
  hint: { fontSize: 13, textAlign: 'center' },
  footer: { padding: 24 },
});
