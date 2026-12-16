import { useDeleteAllConversations } from '@ismou-workspace/artemis-contracts/client';
import { Button } from '@ismou-workspace/mobile-ui';
import { useSharedMessages } from '@ismou-workspace/translations/react';
import { useRouter } from 'expo-router';
import { confirm, notifyFailure } from '@/settings/confirm';
import { SettingsPage, SettingsSection } from '@/settings/settings-page';
import { closePanel } from '@/spatial/store';
import { useMessages } from '@/translations';

/** The settings' conversations page: every conversation of the account, deleted at once. */
export default function ConversationsSettingsScreen() {
  const t = useMessages().settings.conversations;
  const shared = useSharedMessages();
  const router = useRouter();
  const remove = useDeleteAllConversations();

  const askDelete = () =>
    confirm({
      title: t.dialogTitle,
      message: t.dialogDescription,
      confirmLabel: t.confirm,
      cancelLabel: shared.common.cancel,
      onConfirm: () =>
        remove.mutate(undefined, {
          // The panel's chat may be gone: the home shows Artemis's main chat, empty again.
          onSuccess: () => {
            closePanel();
            router.navigate('/');
          },
          onError: (error) => notifyFailure(t.failed, error),
        }),
    });

  return (
    <SettingsPage>
      <SettingsSection danger title={t.title} description={t.description}>
        <Button label={t.open} tone="destructive" onPress={askDelete} busy={remove.isPending} />
      </SettingsSection>
    </SettingsPage>
  );
}
