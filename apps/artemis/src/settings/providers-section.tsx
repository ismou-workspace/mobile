import {
  type InferenceRegion,
  InferenceRegionSchema,
  REGIONAL_PRICE_FACTOR,
  REGIONAL_SERVICES,
  type ServiceSetting,
} from '@ismou-workspace/artemis-contracts';
import {
  useRemoveService,
  useRemoveServiceKey,
  useSelectRegion,
} from '@ismou-workspace/artemis-contracts/client';
import {
  ActionSheet,
  ActionSheetOption,
  BarButton,
  Button,
  confirm,
  ListRow,
  Text,
  useColors,
} from '@ismou-workspace/mobile-ui';
import { useSharedMessages } from '@ismou-workspace/translations/react';
import { useRouter } from 'expo-router';
import {
  DotsThreeVerticalIcon,
  GlobeIcon,
  KeyIcon,
  PlusIcon,
  TrashIcon,
} from 'phosphor-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useMessages } from '../translations';
import { notifyFailure } from './confirm';
import { ProviderMark, useProviderFeatures } from './provider-mark';
import { SettingsSection } from './settings-page';

/** The choices of region, the first leaving it to the provider. */
const REGIONS: readonly (InferenceRegion | null)[] = [null, ...InferenceRegionSchema.options];

/** What can be done with one provider set up: its keys, its region, its removal. */
function ProviderActions({ setting, onDone }: { setting: ServiceSetting; onDone: () => void }) {
  const t = useMessages().settings.providers;
  const shared = useSharedMessages();
  const colors = useColors();
  const router = useRouter();
  const remove = useRemoveService();
  const removeKey = useRemoveServiceKey();
  const selectRegion = useSelectRegion();
  const { service, keys, limit, region } = setting;
  const name = t.names[service];

  const toKey = () => {
    onDone();
    router.push({ pathname: '/settings/providers/[service]', params: { service } });
  };

  const askRemoveKey = (keyId: string, keyHint: string) => {
    onDone();
    confirm({
      title: t.removeKey(keyHint),
      confirmLabel: shared.common.remove,
      cancelLabel: shared.common.cancel,
      onConfirm: () =>
        removeKey.mutate(
          { service, keyId },
          { onError: (error) => notifyFailure(t.keyRemoveFailed, error) },
        ),
    });
  };

  const askRemove = () => {
    onDone();
    confirm({
      title: t.removeTitle(name),
      message: `${t.removeDescriptions[service]} ${t.removeKeys(keys.length)}`,
      confirmLabel: shared.common.remove,
      cancelLabel: shared.common.cancel,
      onConfirm: () =>
        remove.mutate(service, { onError: (error) => notifyFailure(t.removeFailed, error) }),
    });
  };

  return (
    <>
      <Text style={styles.sheetTitle}>{name}</Text>
      {limit === 1 ? (
        <ActionSheetOption label={t.replaceKey} icon={KeyIcon} onPress={toKey} />
      ) : keys.length < limit ? (
        <ActionSheetOption label={t.addKey} icon={PlusIcon} onPress={toKey} />
      ) : null}
      {keys.length > 1
        ? keys.map((key) => (
            <ActionSheetOption
              key={key.id}
              label={t.removeKey(key.keyHint)}
              icon={KeyIcon}
              onPress={() => askRemoveKey(key.id, key.keyHint)}
            />
          ))
        : null}
      {REGIONAL_SERVICES.includes(service) ? (
        <>
          <Text style={[styles.sheetCaption, { color: colors.muted }]}>{t.region.label(name)}</Text>
          {REGIONS.map((value) => (
            <ActionSheetOption
              key={value ?? 'auto'}
              label={t.region[value ?? 'auto']}
              description={value ? t.region.price(REGIONAL_PRICE_FACTOR) : undefined}
              icon={GlobeIcon}
              selected={region === value}
              onPress={() => {
                onDone();
                selectRegion.mutate(
                  { service, region: value },
                  { onError: (error) => notifyFailure(t.saveFailed, error) },
                );
              }}
            />
          ))}
        </>
      ) : null}
      <ActionSheetOption label={t.remove} icon={TrashIcon} destructive onPress={askRemove} />
    </>
  );
}

/** The providers set up, each with its menu, and adding one. */
export function ProvidersSection({ settings }: { settings: readonly ServiceSetting[] }) {
  const t = useMessages().settings.providers;
  const colors = useColors();
  const router = useRouter();
  const featuresOfProvider = useProviderFeatures();
  // Kept while its sheet slides away.
  const [chosen, setChosen] = useState<ServiceSetting['service']>();
  const [open, setOpen] = useState(false);
  const configured = settings.filter((setting) => setting.keys.length > 0);
  const setting = configured.find((entry) => entry.service === chosen);

  const show = (service: ServiceSetting['service']) => {
    setChosen(service);
    setOpen(true);
  };

  return (
    <SettingsSection title={t.title} description={t.description}>
      {configured.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>{t.emptyTitle}</Text>
          <Text style={[styles.emptyDescription, { color: colors.muted }]}>
            {t.emptyDescription}
          </Text>
        </View>
      ) : (
        configured.map(({ service, keys, region }) => (
          <ListRow
            key={service}
            title={t.names[service]}
            description={[
              featuresOfProvider(service),
              keys.map((key) => `••••${key.keyHint}`).join(' '),
              region && t.region[region],
            ]
              .filter(Boolean)
              .join(' · ')}
            leading={<ProviderMark service={service} />}
            onPress={() => show(service)}
            trailing={
              <BarButton label={t.options(t.names[service])} onPress={() => show(service)}>
                <DotsThreeVerticalIcon size={20} color={colors.muted} />
              </BarButton>
            }
          />
        ))
      )}
      {configured.length < settings.length ? (
        <Button label={t.add} tone="secondary" onPress={() => router.push('/settings/providers')} />
      ) : null}
      <ActionSheet visible={open && setting !== undefined} onClose={() => setOpen(false)}>
        {setting ? <ProviderActions setting={setting} onDone={() => setOpen(false)} /> : null}
      </ActionSheet>
    </SettingsSection>
  );
}

const styles = StyleSheet.create({
  empty: { alignItems: 'center', gap: 4, paddingVertical: 24 },
  emptyTitle: { fontSize: 16, fontWeight: '600' },
  emptyDescription: { fontSize: 13, textAlign: 'center' },
  sheetTitle: { fontSize: 20, fontWeight: '600', paddingHorizontal: 24 },
  sheetCaption: { fontSize: 13, paddingHorizontal: 24, paddingTop: 8 },
});
