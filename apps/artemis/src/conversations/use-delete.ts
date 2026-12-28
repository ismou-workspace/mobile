import type { ConversationSummary } from '@ismou-workspace/artemis-contracts';
import { useDeleteConversation } from '@ismou-workspace/artemis-contracts/client';
import { confirm, useToast } from '@ismou-workspace/mobile-ui';
import { useMessages } from '@/translations';
import { titleOf } from './title';

/** Deletes a conversation, asked first: it has no undo. */
export function useDelete(onDeleted: (conversationId: string) => void) {
  const t = useMessages();
  const toast = useToast();
  const remove = useDeleteConversation();
  return (conversation: Pick<ConversationSummary, 'id' | 'title'>) =>
    confirm({
      title: t.conversations.deleteTitle(titleOf(conversation, t.page.newConversation)),
      text: t.conversations.deleteText,
      confirmLabel: t.conversations.delete,
      cancelLabel: t.conversations.cancel,
      danger: true,
      onConfirm: () =>
        remove.mutate(conversation.id, {
          onSuccess: () => {
            onDeleted(conversation.id);
            toast({ message: t.conversations.deleted });
          },
          onError: () => toast({ message: t.conversations.failed }),
        }),
    });
}
