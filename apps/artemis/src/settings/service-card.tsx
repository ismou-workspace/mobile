import { MIN_SERVICE_KEY_LENGTH, type ServiceSetting } from '@ismou-workspace/artemis-contracts';
import { useRemoveService, useSaveService } from '@ismou-workspace/artemis-contracts/client';
import { Button, Field, notify, Text, useColors } from '@ismou-workspace/mobile-ui';
import { useSharedMessages } from '@ismou-workspace/translations/react';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useMessages } from '../translations';
import { confirm, notifyFailure } from './confirm';
import { SettingsSection } from './settings-page';

/**
 * One outside service: whether it is set, and its key. The saved key never comes back: its field
 * stays empty, showing its last characters, and a new key replaces it.
 */
export function ServiceCard({ setting }: { setting: ServiceSetting }) {
  const t = useMessages().settings.services;
  const shared = useSharedMessages();
  const colors = useColors();
  const { service } = setting;
  const name = t.names[service];
  const save = useSaveService();
  const remove = useRemoveService();
  const [key, setKey] = useState('');

  const trimmed = key.trim();
  const tooShort = trimmed !== '' && trimmed.length < MIN_SERVICE_KEY_LENGTH;

  const submit = () =>
    save.mutate(
      { service, input: { key: trimmed } },
      {
        onSuccess: () => {
          setKey('');
          notify(t.saved(name));
        },
        onError: (error) => notifyFailure(t.saveFailed, error),
      },
    );

  const askRemove = () =>
    confirm({
      title: t.removeTitle(name),
      message: t.removeDescriptions[service],
      confirmLabel: shared.common.remove,
      cancelLabel: shared.common.cancel,
      onConfirm: () =>
        remove.mutate(service, { onError: (error) => notifyFailure(t.removeFailed, error) }),
    });

  return (
    <SettingsSection title={name} description={t.descriptions[service]}>
      <View
        style={[
          styles.status,
          { backgroundColor: setting.configured ? colors.accent : colors.surfaceStrong },
        ]}
      >
        <Text
          style={[
            styles.statusText,
            { color: setting.configured ? colors.accentText : colors.muted },
          ]}
        >
          {setting.configured ? t.configured : t.notConfigured}
        </Text>
      </View>
      <Field
        label={t.key}
        hint={setting.keyHint ? t.keyReplaced : undefined}
        error={tooShort ? t.keyTooShort(MIN_SERVICE_KEY_LENGTH) : undefined}
        placeholder={setting.keyHint ? `••••••••${setting.keyHint}` : undefined}
        value={key}
        onChangeText={setKey}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="off"
      />
      <Button
        label={shared.common.save}
        onPress={submit}
        busy={save.isPending}
        disabled={trimmed === '' || tooShort}
      />
      {setting.configured ? (
        <Button
          label={shared.common.remove}
          tone="destructive"
          onPress={askRemove}
          busy={remove.isPending}
        />
      ) : null}
    </SettingsSection>
  );
}

const styles = StyleSheet.create({
  status: { alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  statusText: { fontSize: 12, fontWeight: '500' },
});
