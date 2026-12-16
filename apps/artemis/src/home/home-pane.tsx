import { type Agent, MAX_AGENTS } from '@ismou-workspace/artemis-contracts';
import {
  useAgents,
  useAttachments,
  useCapabilities,
  useEntityAttachments,
  useSendTurn,
} from '@ismou-workspace/artemis-contracts/client';
import {
  BarButton,
  EmptyState,
  Loading,
  notifyFailure,
  SectionHeader,
  TopBar,
  useColors,
} from '@ismou-workspace/mobile-ui';
import { useSharedMessages } from '@ismou-workspace/translations/react';
import { useRouter } from 'expo-router';
import { ListIcon, PlusIcon } from 'phosphor-react-native';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { AgentActionsSheet } from '@/agents/agent-actions-sheet';
import { AgentRow } from '@/agents/agent-row';
import { Composer } from '@/chat/composer';
import { Thread } from '@/chat/thread';
import { isShown, openPanel, showPage, useSpatialState } from '@/spatial/store';
import { useMessages } from '@/translations';

/** The home's list: each agent, with its conversation; its own add button; the agents' menus. */
function AgentsList() {
  const colors = useColors();
  const t = useMessages();
  const shared = useSharedMessages();
  const router = useRouter();
  const agents = useAgents();
  const { panel } = useSpatialState();
  const [menu, setMenu] = useState<{ agent: Agent; visible: boolean }>();
  const full = (agents.data?.length ?? 0) >= MAX_AGENTS;

  if (agents.isPending) return <Loading label={shared.common.loading} />;
  if (agents.isError) {
    return (
      <EmptyState
        title={t.agents.loadFailed}
        description={agents.error.message}
        action={{ label: shared.common.retry, onPress: () => void agents.refetch() }}
      />
    );
  }
  const list = agents.data ?? [];
  if (list.length === 0) {
    return (
      <EmptyState
        title={t.agents.emptyTitle}
        description={t.agents.emptyDescription}
        action={{ label: t.agents.new, onPress: () => router.push('/agents/form') }}
      />
    );
  }

  return (
    <>
      <FlatList
        data={list}
        keyExtractor={(agent) => agent.id}
        style={styles.list}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <SectionHeader
            label={t.agents.section}
            action={
              <Pressable
                onPress={() => router.push('/agents/form')}
                disabled={full}
                accessibilityRole="button"
                accessibilityLabel={t.agents.new}
                accessibilityState={{ disabled: full }}
                hitSlop={10}
                style={styles.add}
              >
                <PlusIcon size={18} color={full ? colors.border : colors.muted} />
              </Pressable>
            }
          />
        }
        renderItem={({ item }) => (
          <AgentRow
            agent={item}
            active={isShown({ kind: 'agent', agentId: item.id }, panel)}
            onPress={() => openPanel({ kind: 'agent', agentId: item.id })}
            onLongPress={() => setMenu({ agent: item, visible: true })}
          />
        )}
      />
      {menu ? (
        <AgentActionsSheet
          agent={menu.agent}
          visible={menu.visible}
          onClose={() => setMenu({ ...menu, visible: false })}
        />
      ) : null}
    </>
  );
}

/**
 * Artemis's quick message: the composer under the home. Its first message starts a conversation
 * with Artemis, which the panel then shows.
 */
function HomeComposer() {
  const t = useMessages();
  const canSend = useCapabilities().data?.assistant ?? true;
  const attachments = useAttachments();
  const entities = useEntityAttachments();
  const send = useSendTurn(undefined, (conversationId) =>
    openPanel({ kind: 'conversation', conversationId }),
  );
  return (
    <Composer
      attachments={attachments}
      entities={entities}
      entitiesAllowed
      running={false}
      onSend={({ text, fileIds, entities: attached }) =>
        send.mutate(
          { kind: 'message', parentId: null, text, fileIds, entities: attached },
          { onError: (error) => notifyFailure(t.chat.sendFailed, error) },
        )
      }
      onStop={() => undefined}
      disabled={!canSend || send.isPending}
      editing={null}
      onEditSend={() => undefined}
      onEditCancel={() => undefined}
      placeholder={t.home.placeholder}
    />
  );
}

/** The home: Artemis's top bar (its sidebar opens from it), the agents, and Artemis's composer. */
export function HomePane() {
  const colors = useColors();
  const t = useMessages();
  const shared = useSharedMessages();
  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <TopBar
        options={{
          title: t.layout.appName,
          headerLeft: () => (
            <BarButton
              label={shared.ui.appFrame.openNavigation}
              onPress={() => showPage('sidebar')}
            >
              <ListIcon size={24} color={colors.text} />
            </BarButton>
          ),
        }}
        route={{ name: 'home' }}
        navigation={{}}
      />
      <Thread
        messages={[]}
        renderMessage={() => <View />}
        conversationKey="home"
        intro={<AgentsList />}
        composer={<HomeComposer />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  list: { flex: 1 },
  listContent: { paddingVertical: 8, paddingHorizontal: 8, gap: 2 },
  add: { padding: 4 },
});
