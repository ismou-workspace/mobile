import {
  Alert,
  Brain,
  Button,
  ConfirmDialog,
  EmptyState,
  FileText,
  formatRelative,
  messages,
  Panel,
  Row,
  RowSkeleton,
  Screen,
  showToast,
  space,
  Text,
  Trash,
  useEndInset,
  useTheme,
  WarningCircle,
} from '@ismou-workspace/mobile-ui';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { forgetEverything } from '../../../api/artemis';
import { keys, useMemoryFiles } from '../../../api/queries';
import { memoryFileName } from '../../../features/settings/memory-file-name';
import { texts } from '../../../texts';

const t = texts.settings.memory;
const f = texts.settings.forgetAll;

/** What Artemis remembers of the account: its memory's files, each read and corrected; or all forgotten. */
export default function Memory() {
  const router = useRouter();
  const client = useQueryClient();
  const { ink } = useTheme();
  const endInset = useEndInset();
  const files = useMemoryFiles();
  const [forgetting, setForgetting] = useState(false);
  const [busy, setBusy] = useState(false);
  const sorted = [...(files.data ?? [])].sort((a, b) => a.path.localeCompare(b.path));

  return (
    <Screen title={t.title} onBack={() => router.back()}>
      <Panel>
        <FlatList
          data={sorted}
          keyExtractor={(file) => file.id}
          contentContainerStyle={[styles.list, { paddingBottom: endInset }]}
          ListHeaderComponent={
            <View style={styles.notes}>
              <Text variant="small" tone="muted">
                {t.description}
              </Text>
              {files.error ? (
                <Alert
                  tone="danger"
                  icon={WarningCircle}
                  title={t.loadFailed}
                  description={files.error.message}
                  action={
                    <Button
                      label={messages.tryAgain}
                      size="sm"
                      variant="outline"
                      onPress={() => void files.refetch()}
                    />
                  }
                />
              ) : null}
            </View>
          }
          renderItem={({ item }) => (
            <Row
              media={<FileText size={24} color={ink.mutedForeground} />}
              title={memoryFileName(item.path)}
              description={t.updated(formatRelative(Date.parse(item.updatedAt)))}
              onPress={() =>
                router.push({ pathname: '/settings/memory/[id]', params: { id: item.id } })
              }
            />
          )}
          ListEmptyComponent={
            files.isPending ? (
              <View>
                {[0, 1, 2].map((it) => (
                  <RowSkeleton key={it} />
                ))}
              </View>
            ) : files.data ? (
              <EmptyState icon={Brain} title={t.empty} description={t.emptyDescription} />
            ) : undefined
          }
          ListFooterComponent={
            sorted.length > 0 ? (
              <View style={styles.forget}>
                <Text variant="label">{f.sectionTitle}</Text>
                <Text variant="small" tone="muted">
                  {f.sectionDescription}
                </Text>
                <Button
                  label={f.open}
                  icon={Trash}
                  variant="danger"
                  onPress={() => setForgetting(true)}
                />
              </View>
            ) : undefined
          }
        />
      </Panel>
      <ConfirmDialog
        open={forgetting}
        title={f.title}
        description={f.description}
        confirmLabel={f.confirm}
        destructive
        loading={busy}
        onClose={() => setForgetting(false)}
        onConfirm={() => {
          setBusy(true);
          forgetEverything()
            .then(() => {
              client.setQueryData(keys.memory, []);
              setForgetting(false);
            })
            .catch(() => showToast(f.failed, 'danger'))
            .finally(() => setBusy(false));
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { padding: space.sm, flexGrow: 1 },
  notes: { gap: space.sm, padding: space.sm },
  forget: { gap: space.sm, padding: space.sm, paddingTop: space.xl },
});
