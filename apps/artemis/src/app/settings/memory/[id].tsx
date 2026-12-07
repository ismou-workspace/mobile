import { MAX_MEMORY_FILE_LENGTH, type MemoryFile } from '@ismou-workspace/artemis-contracts';
import {
  Alert,
  Button,
  ConfirmDialog,
  Field,
  IconButton,
  messages,
  Panel,
  PanelScroll,
  RowSkeleton,
  Screen,
  showToast,
  TextArea,
  Trash,
  WarningCircle,
} from '@ismou-workspace/mobile-ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { deleteMemoryFile, getMemoryFile, saveMemoryFile } from '../../../api/artemis';
import { keys } from '../../../api/queries';
import { memoryFileName } from '../../../features/settings/memory-file-name';
import { texts } from '../../../texts';

const t = texts.settings.memory;

/** A file of Artemis's memory: read, corrected, or forgotten. */
export default function MemoryFileScreen() {
  const router = useRouter();
  const client = useQueryClient();
  const { id } = useLocalSearchParams<{ id: string }>();
  const file = useQuery({ queryKey: keys.memoryFile(id), queryFn: () => getMemoryFile(id) });
  const [content, setContent] = useState('');
  const [saving, setSaving] = useState(false);
  const [forgetting, setForgetting] = useState(false);
  const [busy, setBusy] = useState(false);
  const name = file.data ? memoryFileName(file.data.path) : '';
  const tooLong = content.length > MAX_MEMORY_FILE_LENGTH;

  useEffect(() => {
    if (file.data) setContent(file.data.content);
  }, [file.data]);

  const save = () => {
    setSaving(true);
    saveMemoryFile(id, { content })
      .then((saved) => {
        client.setQueryData(keys.memoryFile(id), { ...saved, content });
        client.setQueryData<MemoryFile[]>(keys.memory, (list) =>
          list?.map((it) => (it.id === id ? saved : it)),
        );
        showToast(texts.phone.screens.saved, 'success');
      })
      .catch(() => showToast(t.saveFailed, 'danger'))
      .finally(() => setSaving(false));
  };

  return (
    <Screen
      title={name}
      onBack={() => router.back()}
      actions={
        file.data ? (
          <IconButton icon={Trash} label={t.forget(name)} onPress={() => setForgetting(true)} />
        ) : undefined
      }
    >
      <Panel>
        <PanelScroll>
          {file.data ? (
            <>
              <Field
                label={t.content}
                hint={t.fileDescription}
                error={tooLong ? t.tooLong(MAX_MEMORY_FILE_LENGTH) : undefined}
              >
                <TextArea
                  accessibilityLabel={t.content}
                  lines={14}
                  value={content}
                  onChangeText={setContent}
                />
              </Field>
              <Button
                label={texts.phone.screens.save}
                loading={saving}
                disabled={tooLong || content === file.data.content}
                onPress={save}
              />
            </>
          ) : file.error ? (
            <Alert
              tone="danger"
              icon={WarningCircle}
              title={t.loadFailed}
              description={file.error.message}
              action={
                <Button
                  label={messages.tryAgain}
                  size="sm"
                  variant="outline"
                  onPress={() => void file.refetch()}
                />
              }
            />
          ) : (
            <RowSkeleton />
          )}
        </PanelScroll>
      </Panel>
      <ConfirmDialog
        open={forgetting}
        title={t.forget(name)}
        confirmLabel={t.forget(name)}
        destructive
        loading={busy}
        onClose={() => setForgetting(false)}
        onConfirm={() => {
          setBusy(true);
          deleteMemoryFile(id)
            .then(() => {
              client.setQueryData<MemoryFile[]>(keys.memory, (list) =>
                list?.filter((it) => it.id !== id),
              );
              setForgetting(false);
              router.back();
            })
            .catch(() => showToast(t.forgetFailed, 'danger'))
            .finally(() => setBusy(false));
        }}
      />
    </Screen>
  );
}
