import type { ConversationSummary } from '@ismou-workspace/artemis-contracts';
import { useUpdateConversation } from '@ismou-workspace/artemis-contracts/client';
import { Dialog, Field, useToast } from '@ismou-workspace/mobile-ui';
import { useState } from 'react';
import { useMessages } from '@/translations';

const MAX_TITLE = 200;

/** Renames a conversation; the toast takes it back. */
export function RenameDialog({
  conversation,
  onClose,
}: {
  conversation: Pick<ConversationSummary, 'id' | 'title'>;
  onClose: () => void;
}) {
  const t = useMessages().conversations;
  const toast = useToast();
  const update = useUpdateConversation();
  const [title, setTitle] = useState(conversation.title ?? '');
  const tooLong = title.trim().length > MAX_TITLE;
  const rename = (to: string) =>
    update.mutateAsync({ conversationId: conversation.id, update: { title: to } });
  const save = () => {
    const before = conversation.title;
    onClose();
    rename(title.trim()).then(
      () => toast({ message: t.renamed, ...(before && { undo: () => rename(before) }) }),
      () => toast({ message: t.failed }),
    );
  };
  return (
    <Dialog
      visible
      onClose={onClose}
      title={t.rename}
      actions={[
        { label: t.cancel, variant: 'mist', onPress: onClose },
        { label: t.save, onPress: save, disabled: title.trim() === '' || tooLong },
      ]}
    >
      <Field
        label={t.name}
        value={title}
        onChangeText={setTitle}
        error={tooLong ? t.tooLong : undefined}
        autoFocus
        onSubmitEditing={() => title.trim() && !tooLong && save()}
      />
    </Dialog>
  );
}
