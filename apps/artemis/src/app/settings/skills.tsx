import { MAX_SKILL_BYTES, MAX_SKILLS, type Skill } from '@ismou-workspace/artemis-contracts';
import {
  Alert,
  Button,
  ConfirmDialog,
  EmptyState,
  Fab,
  IconButton,
  messages,
  Panel,
  Plus,
  PuzzlePiece,
  Row,
  RowSkeleton,
  Screen,
  Switch,
  showToast,
  space,
  Text,
  Trash,
  useEndInset,
  WarningCircle,
} from '@ismou-workspace/mobile-ui';
import { useQueryClient } from '@tanstack/react-query';
import { getDocumentAsync } from 'expo-document-picker';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { deleteSkill, updateSkill, uploadSkill } from '../../api/artemis';
import { keys, useSkills } from '../../api/queries';
import { texts } from '../../texts';

const t = texts.settings.skills;
const BYTES_PER_MEGABYTE = 1024 * 1024;

/** The account's skills: each turned on or off, removed; a new one added from a .zip or a SKILL.md. */
export default function Skills() {
  const router = useRouter();
  const client = useQueryClient();
  const endInset = useEndInset(96);
  const skills = useSkills();
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<Skill>();
  const [busy, setBusy] = useState(false);
  const full = (skills.data?.length ?? 0) >= MAX_SKILLS;

  const store = (skill: Skill) =>
    client.setQueryData<Skill[]>(keys.skills, (list) =>
      list?.some((it) => it.id === skill.id)
        ? list.map((it) => (it.id === skill.id ? skill : it))
        : [...(list ?? []), skill],
    );

  const add = async () => {
    if (full) {
      showToast(t.full(MAX_SKILLS), 'danger');
      return;
    }
    const picked = await getDocumentAsync({
      type: ['application/zip', 'text/markdown', 'text/plain', '*/*'],
      copyToCacheDirectory: true,
    });
    if (picked.canceled) return;
    const [file] = picked.assets;
    if (!file) return;
    if ((file.size ?? 0) > MAX_SKILL_BYTES) {
      showToast(t.tooLarge(MAX_SKILL_BYTES / BYTES_PER_MEGABYTE), 'danger');
      return;
    }
    setAdding(true);
    try {
      store(
        await uploadSkill({
          uri: file.uri,
          name: file.name,
          type: file.mimeType ?? 'application/octet-stream',
        }),
      );
      // A skill of the same name replaced the one there was.
      await client.invalidateQueries({ queryKey: keys.skills });
    } catch (error) {
      showToast(error instanceof Error ? error.message : t.uploadFailed, 'danger');
    } finally {
      setAdding(false);
    }
  };

  const toggle = (skill: Skill, enabled: boolean) => {
    store({ ...skill, enabled });
    updateSkill(skill.id, { enabled })
      .then(store)
      .catch(() => {
        store(skill);
        showToast(t.updateFailed, 'danger');
      });
  };

  return (
    <Screen title={t.title} onBack={() => router.back()}>
      <Panel>
        <FlatList
          data={skills.data ?? []}
          keyExtractor={(skill) => skill.id}
          contentContainerStyle={[styles.list, { paddingBottom: endInset }]}
          ListHeaderComponent={
            <View style={styles.notes}>
              <Text variant="small" tone="muted">
                {t.description}
              </Text>
              <Text variant="small" tone="muted">
                {t.addHint}
              </Text>
              {adding ? <Alert tone="info" busy title={t.add} /> : null}
              {skills.error ? (
                <Alert
                  tone="danger"
                  icon={WarningCircle}
                  title={t.loadFailed}
                  description={skills.error.message}
                  action={
                    <Button
                      label={messages.tryAgain}
                      size="sm"
                      variant="outline"
                      onPress={() => void skills.refetch()}
                    />
                  }
                />
              ) : null}
            </View>
          }
          renderItem={({ item }) => (
            <Row
              title={item.name}
              description={item.enabled ? item.description : `${t.off} · ${item.description}`}
              trailing={
                <>
                  <Switch
                    value={item.enabled}
                    accessibilityLabel={item.enabled ? t.turnOff(item.name) : t.turnOn(item.name)}
                    onValueChange={(enabled) => toggle(item, enabled)}
                  />
                  <IconButton
                    icon={Trash}
                    label={t.remove(item.name)}
                    tone="muted"
                    onPress={() => setRemoving(item)}
                  />
                </>
              }
            />
          )}
          ListEmptyComponent={
            skills.isPending ? (
              <View>
                {[0, 1].map((it) => (
                  <RowSkeleton key={it} />
                ))}
              </View>
            ) : skills.data ? (
              <EmptyState icon={PuzzlePiece} title={t.empty} description={t.emptyDescription} />
            ) : undefined
          }
        />
        <Fab icon={Plus} label={t.add} extended onPress={() => void add()} />
      </Panel>
      <ConfirmDialog
        open={removing !== undefined}
        title={removing ? t.remove(removing.name) : ''}
        confirmLabel={removing ? t.remove(removing.name) : ''}
        destructive
        loading={busy}
        onClose={() => setRemoving(undefined)}
        onConfirm={() => {
          if (!removing) return;
          setBusy(true);
          deleteSkill(removing.id)
            .then(() => {
              client.setQueryData<Skill[]>(keys.skills, (list) =>
                list?.filter((it) => it.id !== removing.id),
              );
              setRemoving(undefined);
            })
            .catch(() => showToast(t.removeFailed, 'danger'))
            .finally(() => setBusy(false));
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { padding: space.sm, flexGrow: 1 },
  notes: { gap: space.sm, padding: space.sm },
});
