import { useAppSession } from '@ismou-workspace/app-client';
import {
  MIN_SERVICE_KEY_LENGTH,
  SELF_HOSTED_SERVICES,
  type Service,
  ServiceSchema,
} from '@ismou-workspace/artemis-contracts';
import { useSaveService } from '@ismou-workspace/artemis-contracts/client';
import { Button, Field, notify, Text, useColors } from '@ismou-workspace/mobile-ui';
import { useSharedMessages } from '@ismou-workspace/translations/react';
import { Redirect, Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { notifyFailure } from '@/settings/confirm';
import { SettingsPage } from '@/settings/settings-page';
import { useMessages } from '@/translations';

/** A provider's API key (and, self-hosted, its address), saved: its first, its replacement, or one more. */
function ProviderKey({ service }: { service: Service }) {
  const t = useMessages().settings.providers;
  const shared = useSharedMessages();
  const colors = useColors();
  const router = useRouter();
  const save = useSaveService();
  const [key, setKey] = useState('');
  const [url, setUrl] = useState('');
  const selfHosted = SELF_HOSTED_SERVICES.includes(service);
  const address = url.trim();
  const trimmed = key.trim();
  const incomplete = trimmed === '' || (selfHosted && !URL.canParse(address));
  const tooShort = trimmed !== '' && trimmed.length < MIN_SERVICE_KEY_LENGTH;

  const submit = () =>
    save.mutate(
      { service, input: { key: trimmed, ...(selfHosted && { url: address }) } },
      {
        onSuccess: () => {
          notify(t.saved(t.names[service]));
          // Back to the providers, past the choice of one when it came from there.
          router.dismissTo('/settings/admin');
        },
        onError: (error) => notifyFailure(t.saveFailed, error),
      },
    );

  return (
    <SettingsPage>
      <Stack.Screen options={{ title: t.names[service] }} />
      <Text style={[styles.description, { color: colors.muted }]}>
        {t.keyDescriptions[service]}
      </Text>
      {selfHosted ? (
        <Field
          label={t.address}
          value={url}
          onChangeText={setUrl}
          placeholder="https://"
          keyboardType="url"
          autoCapitalize="none"
          autoCorrect={false}
          autoFocus
        />
      ) : null}
      <Field
        label={t.key}
        error={tooShort ? t.keyTooShort(MIN_SERVICE_KEY_LENGTH) : undefined}
        value={key}
        onChangeText={setKey}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="off"
        autoFocus={!selfHosted}
      />
      <Button
        label={shared.common.save}
        onPress={submit}
        busy={save.isPending}
        disabled={incomplete || tooShort}
      />
    </SettingsPage>
  );
}

export default function ProviderKeyScreen() {
  const { administrator } = useAppSession();
  const service = ServiceSchema.safeParse(useLocalSearchParams().service);
  if (!administrator || !service.success) return <Redirect href="/settings" />;
  return <ProviderKey service={service.data} />;
}

const styles = StyleSheet.create({ description: { fontSize: 13 } });
