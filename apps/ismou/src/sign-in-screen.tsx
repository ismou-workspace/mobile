import { codeOf } from '@ismou-workspace/mobile-account';
import { forgetRequest, returnToApp, signIn } from '@ismou-workspace/mobile-authenticator';
import { AppIcon, Field, Link, PageState, Text } from '@ismou-workspace/mobile-ui';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { parseAddress } from './address';
import { probeServer } from './server';
import { useMessages } from './translations';

type Failure = 'empty' | 'invalid' | 'none' | 'silent' | 'closed';

/**
 * Where the person types the address of their server and signs in: the core's page opens in the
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
  const t = useMessages();
  const [address, setAddress] = useState('');
  const [failure, setFailure] = useState<Failure | { reason: string }>();
  /** An `http` address of the local network, waiting for the person to go on all the same. */
  const [doubted, setDoubted] = useState(false);
  const [insecure, setInsecure] = useState(false);
  const [busy, setBusy] = useState(false);
  const appName = returnTo ? t.ismou.apps[returnTo] : undefined;

  const type = (text: string) => {
    setAddress(text);
    setFailure(undefined);
    setDoubted(false);
    setInsecure(false);
  };

  const connect = async (url: string) => {
    setBusy(true);
    setFailure(undefined);
    try {
      const found = await probeServer(url);
      if (found !== 'ismou') return setFailure(found);
      await signIn(url, scope);
      // The account is there, with the permission: the request is over, and the app that asked is
      // brought back, if one did.
      await forgetRequest().catch(() => undefined);
      if (returnTo) await returnToApp(returnTo).catch(() => undefined);
    } catch (cause) {
      const reason = cause instanceof Error ? cause.message : '';
      setFailure(codeOf(cause) === 'CANCELLED' || !reason ? 'closed' : { reason });
    } finally {
      setBusy(false);
    }
  };

  const submit = (anyway = false) => {
    const parsed = parseAddress(address);
    if ('error' in parsed) return setFailure(parsed.error);
    setInsecure(parsed.insecure !== 'no');
    setDoubted(parsed.insecure === 'local');
    if (parsed.insecure === 'no' || (anyway && parsed.insecure === 'local')) {
      void connect(parsed.url);
    }
  };

  const error =
    failure === undefined
      ? insecure
        ? t.signIn.errors.insecure
        : undefined
      : typeof failure === 'string'
        ? t.signIn.errors[failure]
        : t.signIn.errors.failed(failure.reason);

  return (
    <PageState
      mark={<AppIcon app="settings" size={88} label={t.ismou.name} />}
      title={t.signIn.title}
      text={t.signIn.description}
      action={{
        label: busy ? t.signIn.busy : failure === 'closed' ? t.signIn.again : t.signIn.action,
        onPress: () => submit(),
        busy,
      }}
    >
      <View style={styles.form}>
        <Field
          label={t.signIn.addressLabel}
          error={error}
          value={address}
          onChangeText={type}
          placeholder={t.signIn.addressPlaceholder}
          keyboardType="url"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="url"
          returnKeyType="go"
          onSubmitEditing={() => submit()}
          editable={!busy}
        />
        {doubted && !busy ? <Link label={t.signIn.anyway} onPress={() => submit(true)} /> : null}
        {appName ? (
          <Text variant="small" style={styles.center}>
            {t.account.asked.text(appName)}
          </Text>
        ) : null}
      </View>
    </PageState>
  );
}

const styles = StyleSheet.create({ form: { gap: 8 }, center: { textAlign: 'center' } });
