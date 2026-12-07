import type { ConversationSummary } from '@ismou-workspace/artemis-contracts';
import {
  ActionSheet,
  ChoiceSheet,
  ConfirmDialog,
  FolderMinus,
  FolderSimple,
  PencilSimple,
  type SheetAction,
  SheetTitle,
  showToast,
  TextSheet,
  Trash,
} from '@ismou-workspace/mobile-ui';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { deleteConversation, updateConversation } from '../../api/artemis';
import { keys, useProjects, useRefreshConversation } from '../../api/queries';
import { texts } from '../../texts';

const t = texts.conversations;

/** A conversation's name as people read it. */
export const titleOf = (conversation: Pick<ConversationSummary, 'title'>) =>
  conversation.title ?? t.untitled;

/** The value the move sheet gives "outside any project". */
const NO_PROJECT = '';

/**
 * What can be done with a conversation, from a long press or its screen's menu: rename it, move
 * it to a project or out of it, delete it. `onDeleted` follows a deletion (leaving its screen).
 */
export function useConversationMenu(onDeleted?: (conversationId: string) => void) {
  const client = useQueryClient();
  const refresh = useRefreshConversation();
  const projects = useProjects();
  const [target, setTarget] = useState<ConversationSummary>();
  const [step, setStep] = useState<'menu' | 'rename' | 'move' | 'delete'>();
  const [deleting, setDeleting] = useState(false);
  const close = () => setStep(undefined);

  const move = (conversation: ConversationSummary, projectId: string | null) =>
    updateConversation(conversation.id, { projectId })
      .then(() => refresh(conversation.id))
      .catch(() => showToast(t.moveFailed(titleOf(conversation)), 'danger'));

  const actions: SheetAction[] = target
    ? [
        { label: texts.phone.rename, icon: PencilSimple, onPress: () => setStep('rename') },
        ...(target.temporary
          ? []
          : [{ label: t.moveToProject, icon: FolderSimple, onPress: () => setStep('move') }]),
        ...(target.projectId
          ? [
              {
                label: t.removeFromProject,
                icon: FolderMinus,
                onPress: () => void move(target, null),
              },
            ]
          : []),
        {
          label: texts.phone.delete,
          icon: Trash,
          destructive: true,
          onPress: () => setStep('delete'),
        },
      ]
    : [];

  const sheets = (
    <>
      <ActionSheet
        open={step === 'menu'}
        onClose={close}
        header={target ? <SheetTitle title={titleOf(target)} /> : undefined}
        actions={actions}
      />
      <TextSheet
        open={step === 'rename'}
        title={t.rename.title}
        label={t.rename.name}
        initial={target?.title ?? ''}
        submit={texts.phone.rename}
        maxLength={200}
        onSubmit={(title) =>
          target
            ? updateConversation(target.id, { title })
                .then(() => refresh(target.id))
                .catch(() => showToast(t.rename.failed, 'danger'))
            : Promise.resolve()
        }
        onClose={close}
      />
      <ChoiceSheet
        open={step === 'move'}
        onClose={close}
        title={t.moveToProject}
        choices={[
          { value: NO_PROJECT, label: texts.phone.noProject },
          ...(projects.data ?? []).map((project) => ({ value: project.id, label: project.name })),
        ]}
        value={target?.projectId ?? NO_PROJECT}
        onChange={(projectId) => {
          if (target) void move(target, projectId === NO_PROJECT ? null : projectId);
        }}
      />
      <ConfirmDialog
        open={step === 'delete'}
        title={t.delete.title(target ? titleOf(target) : '')}
        description={t.delete.description}
        confirmLabel={texts.phone.delete}
        destructive
        loading={deleting}
        onClose={close}
        onConfirm={() => {
          if (!target) return;
          setDeleting(true);
          deleteConversation(target.id)
            .then(() => {
              client.setQueryData<ConversationSummary[]>(keys.conversations, (list) =>
                list?.filter((it) => it.id !== target.id),
              );
              client.removeQueries({ queryKey: keys.conversation(target.id) });
              close();
              onDeleted?.(target.id);
            })
            .catch(() => showToast(t.delete.failed, 'danger'))
            .finally(() => setDeleting(false));
        }}
      />
    </>
  );

  return {
    open: (conversation: ConversationSummary) => {
      setTarget(conversation);
      setStep('menu');
    },
    sheets,
  };
}
