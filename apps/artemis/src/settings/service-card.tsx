import { MIN_SERVICE_KEY_LENGTH, type ServiceSetting } from '@ismou-workspace/artemis-contracts';
import {
  useRemoveService,
  useRemoveServiceKey,
  useSaveService,
} from '@ismou-workspace/artemis-contracts/client';
import { Button, Field, notify, Text, useColors } from '@ismou-workspace/mobile-ui';
import { useSharedMessages } from '@ismou-workspace/translations/react';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useMessages } from '../translations';
import { confirm, notifyFailure } from './confirm';
import { SettingsSection } from './settings-page';

/**
 * One outside service: its keys (their last characters, each removable) and the field that adds
 * one. A service takes one key, which the field replaces; Brave Search takes three. The saved keys
 * never come back: they show by their last characters only.
 */
export function ServiceCard({ setting }: { setting: ServiceSetting }) {
  const t = useMessages().settings.services;
  const shared = useSharedMessages();
  const colors = useColors();
  const { service, keys, limit } = setting;
  const name = t.names[service];
  const save = useSaveService();
  const remove = useRemoveService();
  const removeKey = useRemoveServiceKey();
  const [key, setKey] = useState('');
  // A one-key service's field replaces its key; the others add one while they have room.
  const canAdd = limit === 1 || keys.length < limit;
  const latest = keys.at(-1);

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

  const askRemoveKey = (keyId: string, keyHint: string) =>
    confirm({
      title: t.removeKey(keyHint),
      message: t.removeDescriptions[service],
      confirmLabel: shared.common.remove,
      cancelLabel: shared.common.cancel,
      onConfirm: () =>
        removeKey.mutate(
          { service, keyId },
          { onError: (error) => notifyFailure(t.keyRemoveFailed, error) },
        ),
    });

  const askRemoveAll = () =>
    confirm({
      title: t.removeTitle(name),
      message: t.removeKeys(keys.length),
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
          { backgroundColor: keys.length > 0 ? colors.accent : colors.surfaceStrong },
        ]}
      >
        <Text
          style={[styles.statusText, { color: keys.length > 0 ? colors.accentText : colors.muted }]}
        >
          {keys.length > 0 ? t.keyCount(keys.length, limit) : t.notConfigured}
        </Text>
      </View>
      {keys.map((saved) => (
        <View key={saved.id} style={styles.key}>
          <Text style={[styles.keyText, { color: colors.muted }]}>••••••••{saved.keyHint}</Text>
          <Button
            label={shared.common.remove}
            tone="destructive"
            onPress={() => askRemoveKey(saved.id, saved.keyHint)}
            busy={removeKey.isPending}
          />
        </View>
      ))}
      {canAdd ? (
        <>
          <Field
            label={t.key}
            hint={latest && limit === 1 ? t.keyReplaced : undefined}
            error={tooShort ? t.keyTooShort(MIN_SERVICE_KEY_LENGTH) : undefined}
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
        </>
      ) : null}
      {keys.length > 1 ? (
        <Button
          label={t.removeAll}
          tone="destructive"
          onPress={askRemoveAll}
          busy={remove.isPending}
        />
      ) : null}
    </SettingsSection>
  );
}

const styles = StyleSheet.create({
  status: { alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  statusText: { fontSize: 12, fontWeight: '500' },
  key: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  keyText: { fontSize: 14, fontVariant: ['tabular-nums'] },
});
