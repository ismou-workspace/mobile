import type { PlatformGate } from '@ismou-workspace/mobile-platform';
import { BrandMark, Button, notify, Text, useColors } from '@ismou-workspace/mobile-ui';
import { detectLocale } from '@ismou-workspace/translations';
import { LocaleProvider, useSharedMessages } from '@ismou-workspace/translations/react';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useMessages } from './translations';

/** The phone's language, until the account's is known. */
const deviceLocale = detectLocale([Intl.DateTimeFormat().resolvedOptions().locale]);

/** What shows until Artemis's session is open: the account's step, in the phone's language. */
export function renderGate(gate: PlatformGate) {
  return (
    <LocaleProvider locale={deviceLocale}>
      <Gate gate={gate} />
    </LocaleProvider>
  );
}

function Gate({ gate }: { gate: PlatformGate }) {
  const colors = useColors();
  if (gate.status === 'loading') {
    return (
      <View style={[styles.screen, styles.center, { backgroundColor: colors.background }]}>
        <BrandMark size={120} />
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }
  return <GateStep gate={gate} />;
}

/** The mascot, what happened, and the one thing to do about it. */
function GateStep({ gate }: { gate: Exclude<PlatformGate, { status: 'loading' }> }) {
  const colors = useColors();
  const t = useMessages();
  const shared = useSharedMessages();
  const [busy, setBusy] = useState(false);

  const run = (action: () => Promise<void>) => async () => {
    setBusy(true);
    try {
      await action();
    } catch {
      notify(t.gate.signInFailed);
    } finally {
      setBusy(false);
    }
  };

  let title: string;
  let description: string | undefined;
  let action: { label: string; onPress: () => void } | undefined;
  switch (gate.status) {
    case 'signed-out':
      title = t.gate.welcome;
      description = t.gate.signInHint;
      action = { label: t.gate.signIn, onPress: run(gate.signIn) };
      break;
    case 'sign-in-required':
      title = t.gate.signInAgain;
      description = t.gate.signInRequired(gate.account.displayName);
      action = { label: t.gate.signInAgain, onPress: run(gate.signIn) };
      break;
    case 'consent-required':
      title = t.gate.consentTitle;
      description = t.gate.consentDescription;
      action = { label: t.gate.allow, onPress: run(gate.allow) };
      break;
    case 'no-app':
      title = t.gate.noAppTitle;
      description = t.gate.noAppDescription(gate.account.server);
      break;
    case 'unreachable':
      title = t.gate.unreachableTitle;
      description = t.gate.unreachableDescription;
      action = { label: shared.common.retry, onPress: gate.retry };
      break;
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={[styles.center, styles.body]}>
        <BrandMark size={120} />
        <Text style={styles.title}>{title}</Text>
        {description ? (
          <Text style={[styles.description, { color: colors.muted }]}>{description}</Text>
        ) : null}
      </View>
      {action ? (
        <View style={styles.footer}>
          <Button label={action.label} onPress={action.onPress} busy={busy} />
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center', gap: 12 },
  body: { flex: 1, padding: 24 },
  title: { fontSize: 20, fontWeight: '600', textAlign: 'center' },
  description: { fontSize: 14, textAlign: 'center' },
  footer: { padding: 24 },
});
