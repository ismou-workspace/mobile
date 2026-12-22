import { useAppSession } from '@ismou-workspace/app-client';
import { SERVICES } from '@ismou-workspace/artemis-contracts';
import { useServices } from '@ismou-workspace/artemis-contracts/client';
import { ListRow, Loading, Text, useColors } from '@ismou-workspace/mobile-ui';
import { useSharedMessages } from '@ismou-workspace/translations/react';
import { Redirect, useRouter } from 'expo-router';
import { StyleSheet } from 'react-native';
import { ProviderMark, useProviderFeatures } from '@/settings/provider-mark';
import { SettingsList } from '@/settings/settings-page';
import { useMessages } from '@/translations';

/** The providers without a key yet: choosing one goes to its key, back coming here again. */
export default function ProviderChoiceScreen() {
  const { administrator } = useAppSession();
  const t = useMessages().settings.providers;
  const shared = useSharedMessages();
  const colors = useColors();
  const router = useRouter();
  const featuresOfProvider = useProviderFeatures();
  const services = useServices();

  if (!administrator) return <Redirect href="/settings" />;
  if (!services.data) return <Loading label={shared.common.loading} />;
  const offered = SERVICES.filter(
    (service) =>
      !services.data.some((setting) => setting.service === service && setting.keys.length > 0),
  );

  return (
    <SettingsList>
      <Text style={[styles.description, { color: colors.muted }]}>
        {offered.length === 0 ? t.allAdded : t.addDescription}
      </Text>
      {offered.map((service) => (
        <ListRow
          key={service}
          title={t.names[service]}
          description={featuresOfProvider(service)}
          leading={<ProviderMark service={service} />}
          chevron
          onPress={() =>
            router.push({ pathname: '/settings/providers/[service]', params: { service } })
          }
        />
      ))}
    </SettingsList>
  );
}

const styles = StyleSheet.create({ description: { fontSize: 13 } });
