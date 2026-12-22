import type { MemoryFile } from '@ismou-workspace/artemis-contracts';
import {
  memoryFileName,
  useCapabilities,
  useForgetAllMemories,
  useForgetMemoryFile,
  useMemoryFiles,
} from '@ismou-workspace/artemis-contracts/client';
import {
  BarButton,
  Button,
  EmptyState,
  ListRow,
  Loading,
  Text,
  useColors,
} from '@ismou-workspace/mobile-ui';
import { useLocale, useSharedMessages } from '@ismou-workspace/translations/react';
import { Redirect, useRouter } from 'expo-router';
import { FileTextIcon, TrashIcon } from 'phosphor-react-native';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { confirm, notifyFailure } from '@/settings/confirm';
import { SettingsList, SettingsSection } from '@/settings/settings-page';
import { useMessages } from '@/translations';

/** A file of memory: opened to read and correct it, forgotten from its bin. */
function MemoryRow({
  file,
  forgetting,
  onForget,
}: {
  file: MemoryFile;
  forgetting: boolean;
  onForget: () => void;
}) {
  const t = useMessages().settings.memory;
  const colors = useColors();
  const locale = useLocale();
  const router = useRouter();
  const name = memoryFileName(file.path);
  const updated = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(
    new Date(file.updatedAt),
  );
  return (
    <ListRow
      title={name}
      description={t.updated(updated)}
      icon={FileTextIcon}
      onPress={() => router.push({ pathname: '/settings/memory/[id]', params: { id: file.id } })}
      trailing={
        forgetting ? (
          <ActivityIndicator color={colors.muted} />
        ) : (
          <BarButton label={t.forget(name)} onPress={onForget}>
            <TrashIcon size={20} color={colors.muted} />
          </BarButton>
        )
      }
    />
  );
}

/** The settings' memory page: what Artemis remembers about the account, and forgetting it. */
export default function MemorySettingsScreen() {
  const t = useMessages().settings;
  const shared = useSharedMessages();
  const colors = useColors();
  const files = useMemoryFiles();
  const forget = useForgetMemoryFile();
  const forgetAll = useForgetAllMemories();
  const { data: capabilities } = useCapabilities();

  // Without computers there is no memory.
  if (capabilities?.sandbox === false) return <Redirect href="/settings" />;
  if (files.isPending) return <Loading label={t.memory.loading} />;
  if (files.isError) {
    return (
      <EmptyState
        title={t.memory.loadFailed}
        description={files.error.message}
        action={{ label: shared.common.retry, onPress: () => void files.refetch() }}
      />
    );
  }

  const askForget = (file: MemoryFile) => {
    const name = memoryFileName(file.path);
    confirm({
      title: t.memory.forget(name),
      confirmLabel: shared.common.remove,
      cancelLabel: shared.common.cancel,
      onConfirm: () =>
        forget.mutate(file.id, {
          onError: (error) => notifyFailure(t.memory.forgetFailed, error),
        }),
    });
  };

  const askForgetAll = () =>
    confirm({
      title: t.forgetAll.title,
      message: t.forgetAll.description,
      confirmLabel: t.forgetAll.confirm,
      cancelLabel: shared.common.cancel,
      onConfirm: () =>
        forgetAll.mutate(undefined, {
          onError: (error) => notifyFailure(t.forgetAll.failed, error),
        }),
    });

  return (
    <SettingsList>
      <SettingsSection title={t.memory.title} description={t.memory.description}>
        {files.data.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>{t.memory.empty}</Text>
            <Text style={[styles.emptyDescription, { color: colors.muted }]}>
              {t.memory.emptyDescription}
            </Text>
          </View>
        ) : (
          files.data.map((file) => (
            <MemoryRow
              key={file.id}
              file={file}
              forgetting={forget.isPending && forget.variables === file.id}
              onForget={() => askForget(file)}
            />
          ))
        )}
      </SettingsSection>
      <SettingsSection
        title={t.forgetAll.sectionTitle}
        description={t.forgetAll.sectionDescription}
        danger
      >
        <Button
          label={t.forgetAll.open}
          tone="destructive"
          busy={forgetAll.isPending}
          disabled={files.data.length === 0}
          onPress={askForgetAll}
        />
      </SettingsSection>
    </SettingsList>
  );
}

const styles = StyleSheet.create({
  empty: { alignItems: 'center', gap: 4, paddingVertical: 24 },
  emptyTitle: { fontSize: 16, fontWeight: '600' },
  emptyDescription: { fontSize: 13, textAlign: 'center' },
});
