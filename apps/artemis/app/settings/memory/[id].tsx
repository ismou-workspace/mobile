import { MAX_MEMORY_FILE_LENGTH, type MemoryFileContent } from '@ismou-workspace/artemis-contracts';
import {
  memoryFileName,
  useMemoryFile,
  useWriteMemoryFile,
} from '@ismou-workspace/artemis-contracts/client';
import { Button, EmptyState, Field, Loading } from '@ismou-workspace/mobile-ui';
import { useSharedMessages } from '@ismou-workspace/translations/react';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { notifyFailure } from '@/settings/confirm';
import { SettingsPage, SettingsSection } from '@/settings/settings-page';
import { useMessages } from '@/translations';

/** A file of memory, corrected by its owner. */
function MemoryFileForm({ file }: { file: MemoryFileContent }) {
  const t = useMessages().settings.memory;
  const shared = useSharedMessages();
  const router = useRouter();
  const write = useWriteMemoryFile();
  const [content, setContent] = useState(file.content);
  const tooLong = content.length > MAX_MEMORY_FILE_LENGTH;

  const submit = () =>
    write.mutate(
      { fileId: file.id, content },
      {
        onSuccess: () => router.back(),
        onError: (error) => notifyFailure(t.saveFailed, error),
      },
    );

  return (
    <SettingsSection title={memoryFileName(file.path)} description={t.fileDescription}>
      <Field
        label={t.content}
        value={content}
        onChangeText={setContent}
        error={tooLong ? t.tooLong(MAX_MEMORY_FILE_LENGTH) : undefined}
        multiline
        autoCorrect={false}
      />
      <Button
        label={shared.common.save}
        onPress={submit}
        busy={write.isPending}
        disabled={tooLong || content === file.content}
      />
    </SettingsSection>
  );
}

/** The settings' page of one file of memory. */
export default function MemoryFileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useMessages().settings.memory;
  const shared = useSharedMessages();
  const file = useMemoryFile(id);

  if (file.isPending) return <Loading label={t.loading} />;
  if (file.isError) {
    return (
      <EmptyState
        title={t.loadFailed}
        description={file.error.message}
        action={{ label: shared.common.retry, onPress: () => void file.refetch() }}
      />
    );
  }
  return (
    <>
      <Stack.Screen options={{ title: memoryFileName(file.data.path) }} />
      <SettingsPage>
        <MemoryFileForm file={file.data} />
      </SettingsPage>
    </>
  );
}
