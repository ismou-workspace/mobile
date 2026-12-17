import { useAppSession } from '@ismou-workspace/app-client';
import { useServices } from '@ismou-workspace/artemis-contracts/client';
import { EmptyState, Loading, Text, useColors } from '@ismou-workspace/mobile-ui';
import { useSharedMessages } from '@ismou-workspace/translations/react';
import { Redirect } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { ServiceCard } from '@/settings/service-card';
import { SettingsPage } from '@/settings/settings-page';
import { useMessages } from '@/translations';

/**
 * The settings' administration page: the outside services Artemis reaches, for everyone. Only
 * administrators of the platform's apps see it.
 */
export default function AdminSettingsScreen() {
  const { administrator } = useAppSession();
  if (!administrator) return <Redirect href="/settings" />;
  return <Services />;
}

function Services() {
  const t = useMessages().settings.services;
  const shared = useSharedMessages();
  const colors = useColors();
  const services = useServices();

  if (services.isPending) return <Loading label={shared.common.loading} />;
  if (services.isError) {
    return (
      <EmptyState
        title={t.loadFailed}
        description={services.error.message}
        action={{ label: shared.common.retry, onPress: () => void services.refetch() }}
      />
    );
  }
  return (
    <SettingsPage>
      <View style={styles.heading}>
        <Text style={styles.title}>{t.title}</Text>
        <Text style={[styles.description, { color: colors.muted }]}>{t.description}</Text>
      </View>
      {services.data.map((setting) => (
        // Saved: the card starts again from what the server says.
        <ServiceCard
          key={`${setting.service}:${setting.keys.map((saved) => saved.id).join(',')}`}
          setting={setting}
        />
      ))}
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  heading: { gap: 4 },
  title: { fontSize: 17, fontWeight: '600' },
  description: { fontSize: 13 },
});
