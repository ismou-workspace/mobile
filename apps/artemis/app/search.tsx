import type {
  Agent,
  ConversationSummary,
  MessageResult,
  SearchKind,
  SearchResults,
} from '@ismou-workspace/artemis-contracts';
import { useAgents, useSearch } from '@ismou-workspace/artemis-contracts/client';
import {
  BrandMark,
  EmptyState,
  FilterChip,
  SectionHeader,
  Text,
  TextInput,
  useColors,
} from '@ismou-workspace/mobile-ui';
import { useLocale, useSharedMessages } from '@ismou-workspace/translations/react';
import { useRouter } from 'expo-router';
import {
  ChatCircleIcon,
  ChatsCircleIcon,
  MagnifyingGlassIcon,
  RobotIcon,
  XIcon,
} from 'phosphor-react-native';
import { type ReactNode, useState } from 'react';
import { ActivityIndicator, Pressable, SectionList, StyleSheet, View } from 'react-native';
import { AgentMascot } from '@/agents/agent-mascot';
import { AccountAvatar } from '@/sidebar/account-avatar';
import { openPanel, type PanelTarget } from '@/spatial/store';
import { useMessages } from '@/translations';

/** The size of a result's picture. */
const MEDIA_SIZE = 40;

interface Result {
  id: string;
  title: string;
  media: ReactNode;
  details: string[];
  onPress: () => void;
}

function groupOf<Kind extends SearchKind>(results: SearchResults | undefined, kind: Kind) {
  return results?.groups.find(
    (group): group is Extract<SearchResults['groups'][number], { kind: Kind }> =>
      group.kind === kind,
  );
}

/**
 * Search across Artemis: the agents (by their name), the Artemis conversations (by their title) and
 * their messages; with nothing typed, the latest of each. A result opens in the panel, then the
 * search closes: an agent's chat, a conversation, a message at its place in it.
 */
export default function SearchScreen() {
  const colors = useColors();
  const t = useMessages();
  const shared = useSharedMessages();
  const locale = useLocale();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<SearchKind>();
  const searching = query.trim() !== '';
  const { results, settled, loading } = useSearch(query, searching ? filter : undefined, true);
  const agentList = useAgents().data ?? [];

  const time = new Intl.DateTimeFormat(locale, { timeStyle: 'short' });
  const day = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });
  /** A day in the language spoken: the time for today's. */
  const when = (iso: string) => {
    const date = new Date(iso);
    return date.toDateString() === new Date().toDateString() ? time.format(date) : day.format(date);
  };

  /** Shows the target in the panel, then leaves the search for the home. */
  const show = (target: PanelTarget) => {
    openPanel(target);
    router.back();
  };

  const agentResult = (agent: Agent): Result => ({
    id: agent.id,
    title: agent.name,
    media: <AgentMascot look={agent} size={MEDIA_SIZE} thinking={agent.running} />,
    details: [when(agent.updatedAt)],
    onPress: () => show({ kind: 'agent', agentId: agent.id }),
  });

  const conversationResult = (conversation: ConversationSummary): Result => ({
    id: conversation.id,
    title: conversation.title ?? t.conversations.untitled,
    media: (
      <View style={[styles.media, { backgroundColor: colors.surface }]}>
        <ChatCircleIcon size={20} color={colors.muted} />
      </View>
    ),
    details: [when(conversation.updatedAt)],
    onPress: () => show({ kind: 'conversation', conversationId: conversation.id }),
  });

  const messageResult = (message: MessageResult): Result => {
    // An agent's conversation opens as the agent's chat, at the message.
    const agentId = agentList.find((agent) => agent.conversationId === message.conversation.id)?.id;
    return {
      id: message.id,
      title: message.conversation.title ?? t.conversations.untitled,
      media:
        message.author === 'assistant' ? (
          <BrandMark size={MEDIA_SIZE} />
        ) : (
          <AccountAvatar size={MEDIA_SIZE} />
        ),
      details: [message.excerpt, when(message.createdAt)],
      onPress: () =>
        show(
          agentId
            ? { kind: 'agent', agentId, messageId: message.id }
            : {
                kind: 'conversation',
                conversationId: message.conversation.id,
                messageId: message.id,
              },
        ),
    };
  };

  const agents = groupOf(results.data, 'agents');
  const conversations = groupOf(results.data, 'conversations');
  const messages = groupOf(results.data, 'messages');
  const sections =
    settled === ''
      ? [
          {
            key: 'agents',
            title: t.agents.section,
            data: (agents?.items ?? []).map(agentResult),
          },
          {
            key: 'recent',
            title: t.search.recent,
            data: (conversations?.items ?? []).map(conversationResult),
          },
        ].filter((section) => section.data.length > 0)
      : [
          {
            key: 'agents',
            title: t.agents.section,
            data: (agents?.items ?? []).map(agentResult),
          },
          {
            key: 'conversations',
            title: t.search.conversations,
            data: (conversations?.items ?? []).map(conversationResult),
          },
          {
            key: 'messages',
            title: t.search.messages,
            data: (messages?.items ?? []).map(messageResult),
          },
        ].filter((section) => section.data.length > 0);

  const chip = (kind: SearchKind, label: string, icon: typeof ChatCircleIcon, count?: number) => (
    <FilterChip
      label={label}
      icon={icon}
      count={count}
      selected={filter === kind}
      onPress={() => setFilter(filter === kind ? undefined : kind)}
    />
  );

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={styles.top}>
        <View
          style={[styles.field, { borderColor: colors.border, backgroundColor: colors.surface }]}
        >
          <MagnifyingGlassIcon size={18} color={colors.muted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t.search.placeholder}
            accessibilityLabel={t.search.placeholder}
            autoFocus
            returnKeyType="search"
            style={styles.input}
          />
          {loading ? <ActivityIndicator size="small" color={colors.muted} /> : null}
          {query !== '' ? (
            <Pressable
              onPress={() => setQuery('')}
              accessibilityRole="button"
              accessibilityLabel={shared.common.close}
              hitSlop={8}
            >
              <XIcon size={18} color={colors.muted} />
            </Pressable>
          ) : null}
        </View>
        {searching ? (
          <View style={styles.chips}>
            {chip('agents', t.agents.section, RobotIcon, agents?.total)}
            {chip('conversations', t.search.conversations, ChatsCircleIcon, conversations?.total)}
            {chip('messages', t.search.messages, ChatCircleIcon, messages?.total)}
          </View>
        ) : null}
      </View>
      {results.isError ? (
        <EmptyState
          title={t.search.failed}
          action={{ label: shared.common.retry, onPress: () => void results.refetch() }}
        />
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(result) => result.id}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={styles.list}
          stickySectionHeadersEnabled={false}
          renderSectionHeader={({ section }) => (
            <View style={styles.sectionHeader}>
              <SectionHeader label={section.title} />
            </View>
          )}
          ListEmptyComponent={
            results.isPending || loading ? undefined : (
              <EmptyState title={t.search.empty} description={t.search.emptyDescription} />
            )
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={item.onPress}
              accessibilityRole="link"
              android_ripple={{ color: colors.border }}
              style={styles.result}
            >
              {item.media}
              <View style={styles.texts}>
                <Text numberOfLines={1} style={styles.title}>
                  {item.title}
                </Text>
                <Text numberOfLines={2} style={[styles.details, { color: colors.muted }]}>
                  {item.details.join(' · ')}
                </Text>
              </View>
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  top: { gap: 12, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 8 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 999,
    paddingHorizontal: 14,
  },
  input: { flex: 1, fontSize: 16, paddingVertical: 10 },
  chips: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  list: { paddingHorizontal: 4, paddingBottom: 32, flexGrow: 1 },
  sectionHeader: { paddingTop: 12, paddingBottom: 4, paddingHorizontal: 12 },
  result: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 24,
  },
  media: {
    width: MEDIA_SIZE,
    height: MEDIA_SIZE,
    borderRadius: MEDIA_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  texts: { flex: 1, gap: 2 },
  title: { fontSize: 15, fontWeight: '500' },
  details: { fontSize: 13 },
});
