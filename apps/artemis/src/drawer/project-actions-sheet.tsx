import type { Project } from '@ismou-workspace/artemis-contracts';
import { useDeleteProject } from '@ismou-workspace/artemis-contracts/client';
import {
  ActionSheet,
  ActionSheetOption,
  notify,
  Text,
  useColors,
} from '@ismou-workspace/mobile-ui';
import { useSharedMessages } from '@ismou-workspace/translations/react';
import { useGlobalSearchParams, usePathname, useRouter } from 'expo-router';
import { PencilSimpleIcon, TrashIcon } from 'phosphor-react-native';
import { Alert, StyleSheet } from 'react-native';
import { useMessages } from '@/translations';
import { projectFormHref, projectHref } from './routes';

/** Asks before deleting a project, then deletes it: its conversations stay, outside any project. */
export function useConfirmDeleteProject() {
  const t = useMessages();
  const shared = useSharedMessages();
  const router = useRouter();
  const pathname = usePathname();
  const { projectId } = useGlobalSearchParams<{ projectId?: string }>();
  const remove = useDeleteProject();
  return (project: Project) =>
    Alert.alert(t.projects.delete.title(project.name), t.projects.delete.description, [
      { text: shared.common.cancel, style: 'cancel' },
      {
        text: shared.common.delete,
        style: 'destructive',
        onPress: () =>
          remove.mutate(project.id, {
            onSuccess: () => {
              // Its page, its form or a new chat in it no longer has a project to show.
              const onIt =
                pathname === String(projectHref(project.id)) ||
                pathname === '/projects/form' ||
                (pathname === '/new' && projectId === project.id);
              if (onIt) router.navigate('/new');
            },
            onError: () => notify(t.projects.delete.failed),
          }),
      },
    ]);
}

/** A project's sheet of actions, opened by a long press in the drawer: edit it, delete it. */
export function ProjectActionsSheet({
  project,
  visible,
  onClose,
}: {
  project: Project;
  visible: boolean;
  onClose: () => void;
}) {
  const colors = useColors();
  const shared = useSharedMessages();
  const router = useRouter();
  const confirmDelete = useConfirmDeleteProject();
  return (
    <ActionSheet visible={visible} onClose={onClose}>
      <Text numberOfLines={1} style={[styles.title, { color: colors.muted }]}>
        {project.name}
      </Text>
      <ActionSheetOption
        label={shared.common.edit}
        icon={PencilSimpleIcon}
        onPress={() => {
          onClose();
          router.navigate(projectFormHref({ projectId: project.id }));
        }}
      />
      <ActionSheetOption
        label={shared.common.delete}
        icon={TrashIcon}
        destructive
        onPress={() => {
          onClose();
          confirmDelete(project);
        }}
      />
    </ActionSheet>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 13, paddingHorizontal: 24, marginBottom: 4 },
});
