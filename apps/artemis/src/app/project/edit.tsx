import {
  MAX_PROJECT_INSTRUCTIONS_LENGTH,
  MAX_PROJECT_NAME_LENGTH,
  PROJECT_COLORS,
  type Project,
  type ProjectColor,
} from '@ismou-workspace/artemis-contracts';
import {
  Button,
  ColorChoice,
  Field,
  Input,
  Panel,
  PanelScroll,
  Screen,
  showToast,
  Text,
  TextArea,
} from '@ismou-workspace/mobile-ui';
import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { createProject, updateProject } from '../../api/artemis';
import { keys, useProjects } from '../../api/queries';
import { texts } from '../../texts';

const t = texts.projects.form;

/** The form of a project, new (no `project`) or edited. */
function ProjectForm({ project }: { project: Project | undefined }) {
  const router = useRouter();
  const client = useQueryClient();
  const [name, setName] = useState(project?.name ?? '');
  const [color, setColor] = useState<ProjectColor>(project?.color ?? 'blue');
  const [instructions, setInstructions] = useState(project?.instructions ?? '');
  const [saving, setSaving] = useState(false);
  const nameTooLong = name.trim().length > MAX_PROJECT_NAME_LENGTH;
  const instructionsTooLong = instructions.trim().length > MAX_PROJECT_INSTRUCTIONS_LENGTH;

  const save = () => {
    const input = { name: name.trim(), color, instructions: instructions.trim() };
    setSaving(true);
    (project ? updateProject(project.id, input) : createProject(input))
      .then((saved) => {
        client.setQueryData<Project[]>(keys.projects, (list) =>
          project ? list?.map((it) => (it.id === saved.id ? saved : it)) : [...(list ?? []), saved],
        );
        void client.invalidateQueries({ queryKey: keys.projects });
        if (project) router.back();
        else router.replace(`/project/${saved.id}`);
      })
      .catch(() => showToast(t.failed, 'danger'))
      .finally(() => setSaving(false));
  };

  return (
    <PanelScroll>
      <Text variant="small" tone="muted">
        {t.description}
      </Text>
      <Field
        label={t.name}
        error={nameTooLong ? t.invalidName(MAX_PROJECT_NAME_LENGTH) : undefined}
      >
        <Input
          accessibilityLabel={t.name}
          placeholder={t.name}
          autoFocus={!project}
          value={name}
          onChangeText={setName}
        />
      </Field>
      <Field label={t.color}>
        <ColorChoice
          colors={PROJECT_COLORS}
          value={color}
          onChange={setColor}
          labelOf={(it) => t.colors[it]}
        />
      </Field>
      <Field
        label={t.instructions}
        hint={t.instructionsHint}
        error={
          instructionsTooLong ? t.instructionsTooLong(MAX_PROJECT_INSTRUCTIONS_LENGTH) : undefined
        }
      >
        <TextArea
          accessibilityLabel={t.instructions}
          placeholder={t.instructionsPlaceholder}
          lines={6}
          value={instructions}
          onChangeText={setInstructions}
        />
      </Field>
      <Button
        label={project ? texts.phone.screens.save : texts.phone.screens.create}
        loading={saving}
        disabled={!name.trim() || nameTooLong || instructionsTooLong}
        onPress={save}
      />
    </PanelScroll>
  );
}

/** A new project (no `id`), or one edited. */
export default function EditProject() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const projects = useProjects();
  const project = id ? projects.data?.find((it) => it.id === id) : undefined;
  const ready = !id || project !== undefined;
  return (
    <Screen title={id ? t.editTitle : t.createTitle} onBack={() => router.back()}>
      <Panel>{ready ? <ProjectForm project={project} /> : null}</Panel>
    </Screen>
  );
}
