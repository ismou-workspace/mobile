import type { ConversationSummary } from '@ismou-workspace/artemis-contracts';
import {
  useDeleteConversation,
  useProjects,
  useUpdateConversation,
} from '@ismou-workspace/artemis-contracts/client';
import {
  ActionSheet,
  ActionSheetOption,
  notify,
  PROJECT_COLOR_HEX,
  Text,
  useColors,
} from '@ismou-workspace/mobile-ui';
import { useSharedMessages } from '@ismou-workspace/translations/react';
import { useGlobalSearchParams, usePathname, useRouter } from 'expo-router';
import {
  CaretLeftIcon,
  FolderMinusIcon,
  FolderSimpleIcon,
  FolderSimplePlusIcon,
  PencilSimpleIcon,
  TrashIcon,
} from 'phosphor-react-native';
import { useEffect, useState } from 'react';
import { Alert, StyleSheet } from 'react-native';
import { useMessages } from '@/translations';
import { conversationHref, projectFormHref, renameHref } from './routes';

/**
 * A conversation's sheet of actions, opened by a long press in the drawer or from the chat's
 * header: rename it, move it into a project or out of it, delete it. Deleting the conversation on
 * screen goes to a new conversation.
 */
export function ConversationActionsSheet({
  conversation,
  visible,
  onClose,
}: {
  conversation: ConversationSummary;
  visible: boolean;
  onClose: () => void;
}) {
  const colors = useColors();
  const t = useMessages();
  const shared = useSharedMessages();
  const router = useRouter();
  const pathname = usePathname();
  const params = useGlobalSearchParams<{ session?: string; projectId?: string }>();
  const projects = useProjects().data ?? [];
  const update = useUpdateConversation();
  const remove = useDeleteConversation();
  // The list of projects to move it into, or the actions.
  const [view, setView] = useState<'actions' | 'projects'>('actions');
  useEffect(() => {
    if (visible) setView('actions');
  }, [visible]);

  const title = conversation.title ?? t.conversations.untitled;
  const shown = pathname === `/c/${conversation.id}`;

  /** The screen this sheet was opened on, as it is: renamed, the conversation comes back to it. */
  const backHere = () => {
    if (shown) return String(conversationHref(conversation.id));
    const query = new URLSearchParams();
    for (const key of ['session', 'projectId'] as const) {
      const value = params[key];
      if (value) query.set(key, value);
    }
    return query.size > 0 ? `${pathname}?${query}` : pathname;
  };

  const move = (projectId: string | null) => {
    onClose();
    update.mutate(
      { conversationId: conversation.id, update: { projectId } },
      { onError: () => notify(t.conversations.moveFailed(title)) },
    );
  };

  const rename = () => {
    onClose();
    router.navigate(renameHref(conversation.id, backHere()));
  };

  const confirmDelete = () => {
    onClose();
    Alert.alert(t.conversations.delete.title(title), t.conversations.delete.description, [
      { text: shared.common.cancel, style: 'cancel' },
      {
        text: shared.common.delete,
        style: 'destructive',
        onPress: () =>
          remove.mutate(conversation.id, {
            onSuccess: () => {
              if (shown) router.navigate('/new');
            },
            onError: () => notify(t.conversations.delete.failed),
          }),
      },
    ]);
  };

  return (
    <ActionSheet visible={visible} onClose={onClose}>
      <Text numberOfLines={1} style={[styles.title, { color: colors.muted }]}>
        {view === 'projects' ? t.conversations.moveToProject : title}
      </Text>
      {view === 'projects' ? (
        <>
          {projects.map((project) => (
            <ActionSheetOption
              key={project.id}
              label={project.name}
              icon={FolderSimpleIcon}
              color={PROJECT_COLOR_HEX[project.color]}
              selected={project.id === conversation.projectId}
              onPress={() => {
                if (project.id === conversation.projectId) onClose();
                else move(project.id);
              }}
            />
          ))}
          <ActionSheetOption
            label={t.layout.newProject}
            icon={FolderSimplePlusIcon}
            onPress={() => {
              // The form creates the project, then moves this conversation into it.
              onClose();
              router.navigate(projectFormHref({ moveConversationId: conversation.id }));
            }}
          />
          <ActionSheetOption
            label={shared.common.back}
            icon={CaretLeftIcon}
            onPress={() => setView('actions')}
          />
        </>
      ) : (
        <>
          <ActionSheetOption
            label={shared.common.rename}
            icon={PencilSimpleIcon}
            onPress={rename}
          />
          {conversation.temporary === null ? (
            <ActionSheetOption
              label={t.conversations.moveToProject}
              icon={FolderSimpleIcon}
              onPress={() => setView('projects')}
            />
          ) : null}
          {conversation.projectId !== null ? (
            <ActionSheetOption
              label={t.conversations.removeFromProject}
              icon={FolderMinusIcon}
              onPress={() => move(null)}
            />
          ) : null}
          <ActionSheetOption
            label={shared.common.delete}
            icon={TrashIcon}
            destructive
            onPress={confirmDelete}
          />
        </>
      )}
    </ActionSheet>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 13, paddingHorizontal: 24, marginBottom: 4 },
});
