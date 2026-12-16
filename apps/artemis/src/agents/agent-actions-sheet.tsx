import type { Agent } from '@ismou-workspace/artemis-contracts';
import { useDeleteAgent } from '@ismou-workspace/artemis-contracts/client';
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
import { PencilSimpleIcon, TrashIcon } from 'phosphor-react-native';
import { StyleSheet } from 'react-native';
import { closePanel, isShown, spatialState } from '@/spatial/store';
import { useMessages } from '@/translations';

/**
 * An agent's sheet of actions, opened by a long press or a menu: change it (its name, colour, form
 * and instructions: its conversation stays), or delete it with its conversation. Deleting the agent
 * on screen empties the panel.
 */
export function AgentActionsSheet({
  agent,
  visible,
  onClose,
}: {
  agent: Agent;
  visible: boolean;
  onClose: () => void;
}) {
  const colors = useColors();
  const t = useMessages();
  const shared = useSharedMessages();
  const router = useRouter();
  const remove = useDeleteAgent();

  const edit = () => {
    onClose();
    router.push({ pathname: '/agents/form', params: { id: agent.id } });
  };

  const askDelete = () => {
    onClose();
    confirm({
      title: t.agents.delete.title(agent.name),
      message: t.agents.delete.description,
      confirmLabel: shared.common.delete,
      cancelLabel: shared.common.cancel,
      onConfirm: () =>
        remove.mutate(agent.id, {
          onSuccess: () => {
            if (isShown({ kind: 'agent', agentId: agent.id }, spatialState().panel)) closePanel();
          },
          onError: (error) => notifyFailure(t.agents.delete.failed, error),
        }),
    });
  };

  return (
    <ActionSheet visible={visible} onClose={onClose}>
      <Text numberOfLines={1} style={[styles.title, { color: colors.muted }]}>
        {agent.name}
      </Text>
      <ActionSheetOption label={shared.common.edit} icon={PencilSimpleIcon} onPress={edit} />
      <ActionSheetOption
        label={shared.common.delete}
        icon={TrashIcon}
        destructive
        onPress={askDelete}
      />
    </ActionSheet>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 13, paddingHorizontal: 24, marginBottom: 4 },
});
