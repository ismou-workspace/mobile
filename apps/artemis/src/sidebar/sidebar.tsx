import { useAppSession } from '@ismou-workspace/app-client';
import {
  type Agent,
  type ConversationSummary,
  MAX_AGENTS,
} from '@ismou-workspace/artemis-contracts';
import { useAgents, useConversations } from '@ismou-workspace/artemis-contracts/client';
import { SectionHeader, Text, useColors } from '@ismou-workspace/mobile-ui';
import { useRouter } from 'expo-router';
import { MagnifyingGlassIcon, PlusIcon } from 'phosphor-react-native';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AgentActionsSheet } from '@/agents/agent-actions-sheet';
import { AgentRow } from '@/agents/agent-row';
import { ConversationActionsSheet } from '@/chat/conversation-actions-sheet';
import { isShown, openPanel, useSpatialState } from '@/spatial/store';
import { useMessages } from '@/translations';
import { AccountAvatar } from './account-avatar';

/**
 * The sidebar: the search, the agents (each opens its conversation in the panel, with a button to
 * add one), then the history of Artemis's own conversations (not an agent's). At its foot, the
 * account (its settings) and a new conversation. A long press on an agent or a conversation opens
 * its actions.
 */
export function Sidebar() {
  const colors = useColors();
  const t = useMessages();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { account } = useAppSession();
  const { panel } = useSpatialState();
  const agents = useAgents();
  const conversations = useConversations();
  const [agentMenu, setAgentMenu] = useState<{ agent: Agent; visible: boolean }>();
  const [conversationMenu, setConversationMenu] = useState<{
    conversation: ConversationSummary;
    visible: boolean;
  }>();
  const agentList = agents.data ?? [];
  const history = (conversations.data ?? []).filter(
    (conversation) => conversation.agentId === null,
  );
  const full = agentList.length >= MAX_AGENTS;

  const header = (
    <View>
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
            style={styles.sectionAction}
          >
            <PlusIcon size={18} color={full ? colors.border : colors.muted} />
          </Pressable>
        }
      />
      {agents.data && agentList.length === 0 ? (
        <Text style={[styles.hint, { color: colors.muted }]}>{t.agents.none}</Text>
      ) : null}
      {agentList.map((agent) => (
        <AgentRow
          key={agent.id}
          agent={agent}
          size="small"
          active={isShown({ kind: 'agent', agentId: agent.id }, panel)}
          onPress={() => openPanel({ kind: 'agent', agentId: agent.id })}
          onLongPress={() => setAgentMenu({ agent, visible: true })}
        />
      ))}
      <View style={styles.historyLabel}>
        <SectionHeader label={t.layout.conversations} />
      </View>
    </View>
  );

  return (
    <View style={[styles.root, { backgroundColor: colors.surface, paddingTop: insets.top + 8 }]}>
      <Pressable
        onPress={() => router.push('/search')}
        accessibilityRole="search"
        accessibilityLabel={t.layout.search}
        style={[styles.search, { backgroundColor: colors.background, borderColor: colors.border }]}
      >
        <MagnifyingGlassIcon size={18} color={colors.muted} />
        <Text style={[styles.searchText, { color: colors.muted }]}>{t.search.placeholder}</Text>
      </Pressable>

      <FlatList
        data={history}
        keyExtractor={(conversation) => conversation.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={header}
        ListEmptyComponent={
          conversations.isPending ? (
            <ActivityIndicator style={styles.loading} color={colors.accent} />
          ) : conversations.isError ? (
            <Pressable onPress={() => void conversations.refetch()} style={styles.item}>
              <Text style={{ color: colors.danger }}>{t.layout.conversationsFailed}</Text>
            </Pressable>
          ) : (
            <Text style={[styles.hint, { color: colors.muted }]}>{t.layout.noConversations}</Text>
          )
        }
        renderItem={({ item: conversation }) => {
          const active = isShown({ kind: 'conversation', conversationId: conversation.id }, panel);
          const title = conversation.title ?? t.conversations.untitled;
          const unread = conversation.unread && !conversation.running && !active;
          return (
            <Pressable
              onPress={() => openPanel({ kind: 'conversation', conversationId: conversation.id })}
              onLongPress={() => setConversationMenu({ conversation, visible: true })}
              accessibilityRole="link"
              accessibilityLabel={unread ? `${title}, ${t.conversations.unread}` : title}
              accessibilityState={{ selected: active }}
              style={[styles.item, active && { backgroundColor: colors.border }]}
            >
              <Text numberOfLines={1} style={styles.title}>
                {title}
              </Text>
              {conversation.running ? (
                <ActivityIndicator size="small" color={colors.muted} />
              ) : unread ? (
                <View style={[styles.unread, { backgroundColor: colors.accent }]} />
              ) : null}
            </Pressable>
          );
        }}
      />

      <View
        style={[
          styles.footer,
          { borderTopColor: colors.border, paddingBottom: Math.max(insets.bottom, 16) },
        ]}
      >
        <Pressable
          onPress={() => router.push('/settings')}
          accessibilityRole="link"
          accessibilityLabel={t.layout.account(account.name)}
          hitSlop={8}
        >
          <AccountAvatar size={48} />
        </Pressable>
        <Pressable
          onPress={() => openPanel({ kind: 'new', session: String(Date.now()) })}
          accessibilityRole="button"
          accessibilityLabel={t.layout.newConversation}
          style={[styles.newButton, { backgroundColor: colors.accent }]}
        >
          <PlusIcon size={20} color={colors.accentText} />
          <Text style={[styles.newButtonText, { color: colors.accentText }]}>
            {t.layout.newConversation}
          </Text>
        </Pressable>
      </View>

      {agentMenu ? (
        <AgentActionsSheet
          agent={agentMenu.agent}
          visible={agentMenu.visible}
          onClose={() => setAgentMenu({ ...agentMenu, visible: false })}
        />
      ) : null}
      {conversationMenu ? (
        <ConversationActionsSheet
          conversation={conversationMenu.conversation}
          visible={conversationMenu.visible}
          onClose={() => setConversationMenu({ ...conversationMenu, visible: false })}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 12 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 999,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  searchText: { fontSize: 15 },
  list: { paddingVertical: 8 },
  sectionAction: { padding: 4 },
  historyLabel: { paddingTop: 16, paddingBottom: 4 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  title: { fontSize: 15, flexShrink: 1, flexGrow: 1 },
  unread: { width: 8, height: 8, borderRadius: 4 },
  hint: { padding: 12, fontSize: 14 },
  loading: { marginTop: 24 },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 16,
    paddingHorizontal: 4,
  },
  newButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 20,
  },
  newButtonText: { fontSize: 16, fontWeight: '600' },
});
