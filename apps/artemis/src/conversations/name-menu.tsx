import type { ConversationSummary } from '@ismou-workspace/artemis-contracts';
import { useDeleteAllConversations } from '@ismou-workspace/artemis-contracts/client';
import { useNativePlatform } from '@ismou-workspace/mobile-platform';
import { confirm, Menu, type MenuItem, useToast } from '@ismou-workspace/mobile-ui';
import {
  BrainIcon,
  ChatsIcon,
  DownloadSimpleIcon,
  PencilSimpleIcon,
  SlidersHorizontalIcon,
  SparkleIcon,
  TrashIcon,
} from 'phosphor-react-native';
import { useState } from 'react';
import { useMessages } from '@/translations';
import { useOpenWeb } from '@/web';
import { downloadConversation } from './download';
import { RenameDialog } from './rename-dialog';
import { titleOf } from './title';
import { useDelete } from './use-delete';

const SETTINGS = '/settings/apps/artemis';

/** What her name opens: the conversation's actions, and on the main one her own. */
export function NameMenu({
  visible,
  onClose,
  conversation,
  main,
  others,
  onConversations,
  onDeleted,
  onCleared,
}: {
  visible: boolean;
  onClose: () => void;
  conversation: Pick<ConversationSummary, 'id' | 'title'> | undefined;
  main: boolean;
  /** How many side conversations there are. */
  others: number;
  onConversations: () => void;
  onDeleted: () => void;
  /** Every conversation was deleted. */
  onCleared: () => void;
}) {
  const t = useMessages();
  const c = t.conversations;
  const toast = useToast();
  const openWeb = useOpenWeb();
  const { transport } = useNativePlatform();
  const [renaming, setRenaming] = useState(false);
  const remove = useDelete(onDeleted);
  const removeAll = useDeleteAllConversations();

  const download = () => {
    if (!conversation) return;
    downloadConversation(transport, conversation.id, titleOf(conversation, c.main)).then(
      (saved) => saved && toast({ message: c.downloaded }),
      () => toast({ message: c.downloadFailed }),
    );
  };
  const saveItem: MenuItem = {
    label: c.download,
    icon: DownloadSimpleIcon,
    disabled: !conversation,
    onPress: download,
  };
  const items: MenuItem[] = main
    ? [
        { label: c.title, icon: ChatsIcon, onPress: onConversations },
        { label: c.memory, icon: BrainIcon, onPress: () => openWeb(`${SETTINGS}/memory`) },
        { label: c.skills, icon: SparkleIcon, onPress: () => openWeb(`${SETTINGS}/skills`) },
        { label: c.settings, icon: SlidersHorizontalIcon, onPress: () => openWeb(SETTINGS) },
        saveItem,
        {
          label: c.deleteAll,
          icon: TrashIcon,
          danger: true,
          onPress: () =>
            confirm({
              title: c.deleteAllTitle,
              text: c.deleteAllText(others),
              confirmLabel: c.deleteAllConfirm,
              cancelLabel: c.cancel,
              danger: true,
              onConfirm: () =>
                removeAll.mutate(undefined, {
                  onSuccess: () => {
                    onCleared();
                    toast({ message: c.allDeleted });
                  },
                  onError: () => toast({ message: c.failed }),
                }),
            }),
        },
      ]
    : [
        {
          label: c.rename,
          icon: PencilSimpleIcon,
          disabled: !conversation,
          onPress: () => setRenaming(true),
        },
        saveItem,
        {
          label: c.delete,
          icon: TrashIcon,
          danger: true,
          disabled: !conversation,
          onPress: () => conversation && remove(conversation),
        },
      ];

  return (
    <>
      <Menu visible={visible} onClose={onClose} items={items} />
      {renaming && conversation ? (
        <RenameDialog conversation={conversation} onClose={() => setRenaming(false)} />
      ) : null}
    </>
  );
}
