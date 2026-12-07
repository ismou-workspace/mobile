import {
  MIN_SERVICE_KEY_LENGTH,
  SERVICES,
  type Service,
  type ServiceSetting,
} from '@ismou-workspace/artemis-contracts';
import {
  Alert,
  Badge,
  Button,
  ConfirmDialog,
  Field,
  Input,
  Key,
  messages,
  Panel,
  PanelScroll,
  RowSkeleton,
  Screen,
  SettingsGroup,
  SettingsRow,
  Sheet,
  SheetTitle,
  Stack,
  showToast,
  space,
  Text,
  Trash,
  WarningCircle,
} from '@ismou-workspace/mobile-ui';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { removeService, saveService } from '../../api/artemis';
import { keys, useServices } from '../../api/queries';
import { texts } from '../../texts';

const t = texts.settings.services;

/** Sets a service's key: a new one replaces the one saved, which never shows again. */
function ServiceSheet({
  setting,
  onClose,
  onRemove,
}: {
  setting: ServiceSetting | undefined;
  onClose: () => void;
  onRemove: (service: Service) => void;
}) {
  const client = useQueryClient();
  const [key, setKey] = useState('');
  const [saving, setSaving] = useState(false);
  const service = setting?.service;
  const tooShort = key.trim().length > 0 && key.trim().length < MIN_SERVICE_KEY_LENGTH;

  const close = () => {
    setKey('');
    onClose();
  };

  const save = () => {
    if (!service) return;
    setSaving(true);
    saveService(service, { key: key.trim() })
      .then((saved) => {
        client.setQueryData<ServiceSetting[]>(keys.services, (list) =>
          list?.map((it) => (it.service === service ? saved : it)),
        );
        void client.invalidateQueries({ queryKey: keys.capabilities });
        showToast(t.saved(t.names[service]), 'success');
        close();
      })
      .catch(() => showToast(t.saveFailed, 'danger'))
      .finally(() => setSaving(false));
  };

  return (
    <Sheet open={setting !== undefined} onClose={close}>
      {service ? (
        <Stack gap="md" style={{ paddingHorizontal: space.sm, paddingBottom: space.sm }}>
          <SheetTitle title={t.names[service]} description={t.descriptions[service]} />
          <Field
            label={t.key}
            hint={setting.configured ? t.keyReplaced : undefined}
            error={tooShort ? t.keyTooShort(MIN_SERVICE_KEY_LENGTH) : undefined}
          >
            <Input
              accessibilityLabel={t.key}
              placeholder={setting.keyHint ? `…${setting.keyHint}` : t.key}
              autoFocus
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              value={key}
              onChangeText={setKey}
              onSubmitEditing={save}
            />
          </Field>
          <Button
            label={texts.phone.screens.save}
            block
            loading={saving}
            disabled={key.trim().length < MIN_SERVICE_KEY_LENGTH}
            onPress={save}
          />
          {setting.configured ? (
            <Button
              label={texts.phone.screens.remove}
              icon={Trash}
              variant="ghost"
              block
              onPress={() => {
                close();
                onRemove(service);
              }}
            />
          ) : null}
        </Stack>
      ) : null}
    </Sheet>
  );
}

/** The services Artemis reaches, for everyone: their keys, set by administrators. */
export default function Administration() {
  const router = useRouter();
  const client = useQueryClient();
  const services = useServices();
  const [editing, setEditing] = useState<ServiceSetting>();
  const [removing, setRemoving] = useState<Service>();
  const [busy, setBusy] = useState(false);
  const settings = SERVICES.flatMap(
    (service) => services.data?.find((it) => it.service === service) ?? [],
  );

  return (
    <Screen title={texts.settings.tabs.administration} onBack={() => router.back()}>
      <Panel>
        <PanelScroll>
          <Text variant="small" tone="muted">
            {t.description}
          </Text>
          {services.data ? (
            <SettingsGroup label={t.title}>
              {settings.map((setting) => (
                <SettingsRow
                  key={setting.service}
                  icon={Key}
                  title={t.names[setting.service]}
                  description={t.descriptions[setting.service]}
                  trailing={
                    <Badge
                      label={setting.configured ? t.configured : t.notConfigured}
                      tone={setting.configured ? 'success' : 'neutral'}
                    />
                  }
                  onPress={() => setEditing(setting)}
                />
              ))}
            </SettingsGroup>
          ) : services.error ? (
            <Alert
              tone="danger"
              icon={WarningCircle}
              title={t.loadFailed}
              description={services.error.message}
              action={
                <Button
                  label={messages.tryAgain}
                  size="sm"
                  variant="outline"
                  onPress={() => void services.refetch()}
                />
              }
            />
          ) : (
            <RowSkeleton />
          )}
        </PanelScroll>
      </Panel>
      <ServiceSheet
        setting={editing}
        onClose={() => setEditing(undefined)}
        onRemove={setRemoving}
      />
      <ConfirmDialog
        open={removing !== undefined}
        title={removing ? t.removeTitle(t.names[removing]) : ''}
        description={removing ? t.removeDescriptions[removing] : undefined}
        confirmLabel={texts.phone.screens.remove}
        destructive
        loading={busy}
        onClose={() => setRemoving(undefined)}
        onConfirm={() => {
          if (!removing) return;
          setBusy(true);
          removeService(removing)
            .then(() => {
              void client.invalidateQueries({ queryKey: keys.services });
              void client.invalidateQueries({ queryKey: keys.capabilities });
              setRemoving(undefined);
            })
            .catch(() => showToast(t.removeFailed, 'danger'))
            .finally(() => setBusy(false));
        }}
      />
    </Screen>
  );
}
