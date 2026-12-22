import { MAX_SKILL_BYTES, MAX_SKILLS, type Skill } from '@ismou-workspace/artemis-contracts';
import {
  useCapabilities,
  useDeleteSkill,
  useSetSkillEnabled,
  useSkills,
  useUploadSkill,
} from '@ismou-workspace/artemis-contracts/client';
import {
  BarButton,
  Button,
  EmptyState,
  ListRow,
  Loading,
  notify,
  Switch,
  Text,
  useColors,
} from '@ismou-workspace/mobile-ui';
import { useSharedMessages } from '@ismou-workspace/translations/react';
import { getDocumentAsync } from 'expo-document-picker';
import { Redirect } from 'expo-router';
import { PuzzlePieceIcon, TrashIcon } from 'phosphor-react-native';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { confirm, notifyFailure } from '@/settings/confirm';
import { SettingsList, SettingsSection } from '@/settings/settings-page';
import { useMessages } from '@/translations';

/** A skill: on or off, and removed from its bin. */
function SkillRow({
  skill,
  removing,
  onToggle,
  onRemove,
}: {
  skill: Skill;
  removing: boolean;
  onToggle: (enabled: boolean) => void;
  onRemove: () => void;
}) {
  const t = useMessages().settings.skills;
  const colors = useColors();
  return (
    <ListRow
      title={skill.enabled ? skill.name : `${skill.name} · ${t.off}`}
      description={skill.description}
      icon={PuzzlePieceIcon}
      iconColor={skill.enabled ? colors.text : colors.muted}
      trailing={
        <View style={styles.actions}>
          <Switch
            value={skill.enabled}
            onValueChange={onToggle}
            label={skill.enabled ? t.turnOff(skill.name) : t.turnOn(skill.name)}
          />
          {removing ? (
            <ActivityIndicator color={colors.muted} />
          ) : (
            <BarButton label={t.remove(skill.name)} onPress={onRemove}>
              <TrashIcon size={20} color={colors.muted} />
            </BarButton>
          )}
        </View>
      }
    />
  );
}

/** The settings' skills page: the skills on the account's computer, added, turned off and on, removed. */
export default function SkillsSettingsScreen() {
  const t = useMessages().settings.skills;
  const shared = useSharedMessages();
  const colors = useColors();
  const skills = useSkills();
  const upload = useUploadSkill();
  const setEnabled = useSetSkillEnabled();
  const remove = useDeleteSkill();
  const { data: capabilities } = useCapabilities();

  // Skills are folders of the person's computer: without computers, there are none.
  if (capabilities?.sandbox === false) return <Redirect href="/settings" />;

  if (skills.isPending) return <Loading label={t.loading} />;
  if (skills.isError) {
    return (
      <EmptyState
        title={t.loadFailed}
        description={skills.error.message}
        action={{ label: shared.common.retry, onPress: () => void skills.refetch() }}
      />
    );
  }

  const full = skills.data.length >= MAX_SKILLS;

  /** A .zip of the skill's folder, or its SKILL.md, from the phone's files. */
  const add = async () => {
    const picked = await getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
    const file = picked.canceled ? undefined : picked.assets[0];
    if (!file) return;
    if ((file.size ?? 0) > MAX_SKILL_BYTES) {
      notify(t.tooLarge(MAX_SKILL_BYTES / 1024 / 1024));
      return;
    }
    upload.mutate(
      { uri: file.uri, name: file.name, type: file.mimeType ?? 'application/octet-stream' },
      { onError: (error) => notifyFailure(t.uploadFailed, error) },
    );
  };

  const askRemove = (skill: Skill) =>
    confirm({
      title: t.remove(skill.name),
      confirmLabel: shared.common.remove,
      cancelLabel: shared.common.cancel,
      onConfirm: () =>
        remove.mutate(skill.id, { onError: (error) => notifyFailure(t.removeFailed, error) }),
    });

  return (
    <SettingsList>
      <SettingsSection title={t.title} description={t.description}>
        {skills.data.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>{t.empty}</Text>
            <Text style={[styles.emptyDescription, { color: colors.muted }]}>
              {t.emptyDescription}
            </Text>
          </View>
        ) : (
          skills.data.map((skill) => (
            <SkillRow
              key={skill.id}
              skill={skill}
              removing={remove.isPending && remove.variables === skill.id}
              onToggle={(enabled) =>
                setEnabled.mutate(
                  { skillId: skill.id, enabled },
                  { onError: (error) => notifyFailure(t.updateFailed, error) },
                )
              }
              onRemove={() => askRemove(skill)}
            />
          ))
        )}
      </SettingsSection>
      <View style={styles.add}>
        <Button
          label={t.add}
          tone="secondary"
          busy={upload.isPending}
          disabled={full}
          onPress={() => void add()}
        />
        <Text style={[styles.hint, { color: colors.muted }]}>
          {full ? t.full(MAX_SKILLS) : t.addHint}
        </Text>
      </View>
    </SettingsList>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  empty: { alignItems: 'center', gap: 4, paddingVertical: 24 },
  emptyTitle: { fontSize: 16, fontWeight: '600' },
  emptyDescription: { fontSize: 13, textAlign: 'center' },
  add: { gap: 6 },
  hint: { fontSize: 12 },
});
