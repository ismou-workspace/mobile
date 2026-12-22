import {
  useCapabilities,
  useDeleteAllConversations,
  useForgetAllMemories,
  useMemoryFiles,
} from '@ismou-workspace/artemis-contracts/client';
import { Button } from '@ismou-workspace/mobile-ui';
import { useSharedMessages } from '@ismou-workspace/translations/react';
import { useRouter } from 'expo-router';
import { confirm, notifyFailure } from '@/settings/confirm';
import { SettingsPage, SettingsSection } from '@/settings/settings-page';
import { closePanel } from '@/spatial/store';
import { useMessages } from '@/translations';

/** Every file of memory, forgotten at once. */
function ForgetEverything() {
  const t = useMessages().settings.forgetAll;
  const shared = useSharedMessages();
  const files = useMemoryFiles();
  const forgetAll = useForgetAllMemories();

  const askForget = () =>
    confirm({
      title: t.title,
      message: t.description,
      confirmLabel: t.confirm,
      cancelLabel: shared.common.cancel,
      onConfirm: () =>
        forgetAll.mutate(undefined, { onError: (error) => notifyFailure(t.failed, error) }),
    });

  return (
    <SettingsSection title={t.sectionTitle} description={t.sectionDescription} danger>
      <Button
        label={t.open}
        tone="destructive"
        busy={forgetAll.isPending}
        disabled={!files.data?.length}
        onPress={askForget}
      />
    </SettingsSection>
  );
}

/**
 * The settings' danger zone: what can't be undone. Every conversation deleted at once, and what
 * Artemis remembers forgotten.
 */
export default function DangerSettingsScreen() {
  // Without computers there is no memory to forget.
  const hasComputer = useCapabilities().data?.sandbox ?? false;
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
      {hasComputer ? <ForgetEverything /> : null}
    </SettingsPage>
  );
}
