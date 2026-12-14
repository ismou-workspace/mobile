import {
  MAX_PROJECT_INSTRUCTIONS_LENGTH,
  MAX_PROJECT_NAME_LENGTH,
  PROJECT_COLORS,
  type Project,
  type ProjectColor,
  ProjectInputSchema,
} from '@ismou-workspace/artemis-contracts';
import {
  useConversations,
  useProjects,
  useSaveProject,
  useUpdateConversation,
} from '@ismou-workspace/artemis-contracts/client';
import {
  BackButton,
  Button,
  ColorSwatches,
  EmptyState,
  Field,
  Loading,
  notify,
  PROJECT_COLOR_HEX,
  Text,
  useColors,
} from '@ismou-workspace/mobile-ui';
import { useSharedMessages } from '@ismou-workspace/translations/react';
import { type Href, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useLayoutEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useConfirmDeleteProject } from '@/drawer/project-actions-sheet';
import { conversationHref, newConversationHref, projectHref } from '@/drawer/routes';
import { useMessages } from '@/translations';

type FormParams = { id?: string; moveConversation?: string; session?: string };

/**
 * Creates a project, or edits one (`id`): its name, colour and instructions. A project created
 * from a conversation's "Move to project" (`moveConversation`) takes that conversation in.
 */
export default function ProjectFormScreen() {
  const { id, moveConversation, session } = useLocalSearchParams<FormParams>();
  const t = useMessages();
  const router = useRouter();
  const projects = useProjects();

  // Drawer screens stay mounted: each opening (`session`) starts a fresh form.
  if (!id) return <ProjectForm key={`new:${session}`} moveConversation={moveConversation} />;
  if (projects.isPending) return <Loading />;
  const existing = projects.data?.find((project) => project.id === id);
  if (!existing) {
    return (
      <EmptyState
        title={t.projects.notFound}
        description={t.projects.notFoundDescription}
        action={{
          label: t.projects.startNew,
          onPress: () => router.navigate(newConversationHref()),
        }}
      />
    );
  }
  return <ProjectForm key={`${existing.id}:${session}`} existing={existing} />;
}

function ProjectForm({
  existing,
  moveConversation,
}: {
  existing?: Project;
  moveConversation?: string;
}) {
  const colors = useColors();
  const t = useMessages();
  const shared = useSharedMessages();
  const router = useRouter();
  const navigation = useNavigation();
  const projects = useProjects();
  const save = useSaveProject();
  const moveIn = useUpdateConversation();
  const moved = useConversations().data?.find((found) => found.id === moveConversation);
  const confirmDelete = useConfirmDeleteProject();
  const form = t.projects.form;

  const [name, setName] = useState(existing?.name ?? '');
  // A new project takes the first colour no project has yet.
  const [color, setColor] = useState<ProjectColor>(
    () =>
      existing?.color ??
      PROJECT_COLORS.find((candidate) => !projects.data?.some((p) => p.color === candidate)) ??
      'blue',
  );
  const [instructions, setInstructions] = useState(existing?.instructions ?? '');
  const [errors, setErrors] = useState<{ name?: string; instructions?: string }>({});
  const busy = save.isPending || moveIn.isPending;

  /** Where the form came from: a conversation to move, the project's page, a new conversation. */
  const back: Href | undefined = moveConversation
    ? conversationHref(moveConversation)
    : existing
      ? projectHref(existing.id)
      : undefined;

  useLayoutEffect(() => {
    navigation.setOptions({
      title: existing ? form.editTitle : form.createTitle,
      headerLeft: () => (
        <BackButton onPress={() => (back ? router.navigate(back) : router.back())} />
      ),
    });
  }, [navigation, existing, form, back, router]);

  const submit = () => {
    const parsed = ProjectInputSchema.safeParse({ name, color, instructions });
    if (!parsed.success) {
      const fields = new Set(parsed.error.issues.map((issue) => issue.path[0]));
      setErrors({
        name: fields.has('name') ? form.invalidName(MAX_PROJECT_NAME_LENGTH) : undefined,
        instructions: fields.has('instructions')
          ? form.instructionsTooLong(MAX_PROJECT_INSTRUCTIONS_LENGTH)
          : undefined,
      });
      return;
    }
    setErrors({});
    save.mutate(
      { project: existing, input: parsed.data },
      {
        onSuccess: (saved) => {
          if (!moveConversation || existing) {
            router.navigate(projectHref(saved.id));
            return;
          }
          moveIn.mutate(
            { conversationId: moveConversation, update: { projectId: saved.id } },
            {
              onSettled: () => router.navigate(conversationHref(moveConversation)),
              onError: () =>
                notify(t.conversations.moveFailed(moved?.title ?? t.conversations.untitled)),
            },
          );
        },
        onError: () => notify(form.failed),
      },
    );
  };

  return (
    <KeyboardAwareScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.form}
      keyboardShouldPersistTaps="handled"
      bottomOffset={24}
    >
      <Text style={[styles.description, { color: colors.muted }]}>{form.description}</Text>
      <Field
        label={form.name}
        value={name}
        onChangeText={setName}
        maxLength={MAX_PROJECT_NAME_LENGTH}
        editable={!busy}
        autoFocus={!existing}
        returnKeyType="next"
        error={errors.name}
      />
      <View style={styles.colors}>
        <Text style={styles.label}>{form.color}</Text>
        <ColorSwatches
          swatches={PROJECT_COLOR_HEX}
          value={color}
          onChange={setColor}
          labelOf={(swatch) => form.colors[swatch]}
          disabled={busy}
        />
      </View>
      <Field
        label={form.instructions}
        hint={form.instructionsHint}
        placeholder={form.instructionsPlaceholder}
        value={instructions}
        onChangeText={setInstructions}
        maxLength={MAX_PROJECT_INSTRUCTIONS_LENGTH}
        editable={!busy}
        multiline
        error={errors.instructions}
      />
      <View style={styles.actions}>
        <Button
          label={existing ? shared.common.save : shared.common.create}
          onPress={submit}
          busy={busy}
        />
        {existing ? (
          <Button
            label={shared.common.delete}
            tone="destructive"
            onPress={() => confirmDelete(existing)}
            disabled={busy}
          />
        ) : null}
      </View>
    </KeyboardAwareScrollView>
  );
}

const styles = StyleSheet.create({
  form: { gap: 16, padding: 16, paddingBottom: 32 },
  description: { fontSize: 14 },
  colors: { gap: 8 },
  label: { fontSize: 13, fontWeight: '500' },
  actions: { gap: 8, marginTop: 8 },
});
