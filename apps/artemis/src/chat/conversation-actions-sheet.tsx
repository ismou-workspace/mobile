import type { ConversationSummary } from '@ismou-workspace/artemis-contracts';
import { useDeleteConversation } from '@ismou-workspace/artemis-contracts/client';
import {
  ActionSheet,
  ActionSheetOption,
  confirm,
  notifyFailure,
  Text,
  useColors,
} from '@ismou-workspace/mobile-ui';
import { useSharedMessages } from '@ismou-workspace/translations/react';
import { useRouter } from 'expo-router';
import { DotsThreeVerticalIcon, PencilSimpleIcon, TrashIcon } from 'phosphor-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { closePanel, isShown, spatialState } from '@/spatial/store';
import { useMessages } from '@/translations';

/**
 * A conversation's sheet of actions, opened by a long press in the sidebar or from the panel's
 * menu: rename it, delete it. Deleting the conversation on screen empties the panel.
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
  const remove = useDeleteConversation();
  const title = conversation.title ?? t.conversations.untitled;

  const rename = () => {
    onClose();
    router.push({
      pathname: '/rename',
      params: { id: conversation.id, session: String(Date.now()) },
    });
  };

  const askDelete = () => {
    onClose();
    confirm({
      title: t.conversations.delete.title(title),
      message: t.conversations.delete.description,
      confirmLabel: shared.common.delete,
      cancelLabel: shared.common.cancel,
      onConfirm: () =>
        remove.mutate(conversation.id, {
          onSuccess: () => {
            if (
              isShown(
                { kind: 'conversation', conversationId: conversation.id },
                spatialState().panel,
              )
            ) {
              closePanel();
            }
          },
          onError: (error) => notifyFailure(t.conversations.delete.failed, error),
        }),
    });
  };

  return (
    <ActionSheet visible={visible} onClose={onClose}>
      <Text numberOfLines={1} style={[styles.title, { color: colors.muted }]}>
        {title}
      </Text>
      <ActionSheetOption label={shared.common.rename} icon={PencilSimpleIcon} onPress={rename} />
      <ActionSheetOption
        label={shared.common.delete}
        icon={TrashIcon}
        destructive
        onPress={askDelete}
      />
    </ActionSheet>
  );
}

/** The panel's button opening the conversation's actions. */
export function ConversationMenuButton({ conversation }: { conversation: ConversationSummary }) {
  const colors = useColors();
  const t = useMessages().thread;
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={t.conversationActions}
        hitSlop={8}
        style={styles.menu}
      >
        <DotsThreeVerticalIcon size={22} color={colors.text} weight="bold" />
      </Pressable>
      <ConversationActionsSheet
        conversation={conversation}
        visible={open}
        onClose={() => setOpen(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 13, paddingHorizontal: 24, marginBottom: 4 },
  menu: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', marginRight: 4 },
});
