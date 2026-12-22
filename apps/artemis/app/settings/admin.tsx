import { useAppSession } from '@ismou-workspace/app-client';
import { useServices } from '@ismou-workspace/artemis-contracts/client';
import { EmptyState, Loading } from '@ismou-workspace/mobile-ui';
import { useSharedMessages } from '@ismou-workspace/translations/react';
import { Redirect } from 'expo-router';
import { FeaturesSection } from '@/settings/features-section';
import { ProvidersSection } from '@/settings/providers-section';
import { SettingsPage } from '@/settings/settings-page';
import { useMessages } from '@/translations';

/**
 * The settings' administration page: the providers Artemis reaches and who does each feature, for
 * everyone. Only administrators of the platform's apps see it.
 */
export default function AdminSettingsScreen() {
  const { administrator } = useAppSession();
  if (!administrator) return <Redirect href="/settings" />;
  return <Administration />;
}

function Administration() {
  const t = useMessages().settings.providers;
  const shared = useSharedMessages();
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
      <ProvidersSection settings={services.data} />
      <FeaturesSection />
    </SettingsPage>
  );
}
