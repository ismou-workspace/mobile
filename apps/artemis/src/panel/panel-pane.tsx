import { ApiError } from '@ismou-workspace/app-client';
import {
  useAgents,
  useCapabilities,
  useConversation,
  useKeepTurn,
} from '@ismou-workspace/artemis-contracts/client';
import {
  BarButton,
  EmptyState,
  Loading,
  Text,
  ThemeProvider,
  TopBar,
  useColors,
} from '@ismou-workspace/mobile-ui';
import { useSharedMessages } from '@ismou-workspace/translations/react';
import { CaretLeftIcon, DotsThreeVerticalIcon } from 'phosphor-react-native';
import { type ReactNode, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AgentActionsSheet } from '@/agents/agent-actions-sheet';
import { AgentMascot } from '@/agents/agent-mascot';
import { ChatIntro } from '@/chat/chat-intro';
import { ConversationMenuButton } from '@/chat/conversation-actions-sheet';
import { ConversationChat } from '@/chat/conversation-chat';
import { openPanel, type PanelTarget, showPage } from '@/spatial/store';
import { useMessages } from '@/translations';

const NOT_FOUND = 404;

/** The panel's top bar: back to the home, its title, and its menu. */
function PanelBar({ title, menu }: { title: ReactNode; menu?: ReactNode }) {
  const colors = useColors();
  const t = useMessages();
  return (
    <TopBar
      options={{
        headerTitle: () => title,
        headerLeft: () => (
          <BarButton label={t.layout.backToArtemis} onPress={() => showPage('home')}>
            <CaretLeftIcon size={24} color={colors.text} />
          </BarButton>
        ),
        headerRight: menu ? () => menu : undefined,
      }}
      route={{ name: 'panel' }}
      navigation={{}}
    />
  );
}

/** The panel's page: its bar, then its content, filling the rest. */
function PanelFrame({ bar, children }: { bar: ReactNode; children: ReactNode }) {
  const colors = useColors();
  return (
    <View style={[styles.frame, { backgroundColor: colors.background }]}>
      {bar}
      <View style={styles.content}>{children}</View>
    </View>
  );
}

function titleText(text: string) {
  return (
    <Text numberOfLines={1} style={styles.title}>
      {text}
    </Text>
  );
}

/** An agent's page takes the agent's colour: its composer, bubbles and primary. Elsewhere, pink. */
function AgentPanel({ agentId, messageId }: { agentId: string; messageId?: string }) {
  const agent = useAgents().data?.find((entry) => entry.id === agentId);
  return (
    <ThemeProvider primary={agent?.color ?? 'pink'}>
      <AgentPanelContent agentId={agentId} messageId={messageId} />
    </ThemeProvider>
  );
}

/** An agent's chat, its mascot and name in the bar; its menu edits or deletes it. */
function AgentPanelContent({ agentId, messageId }: { agentId: string; messageId?: string }) {
  const t = useMessages();
  const colors = useColors();
  const agents = useAgents();
  const agent = agents.data?.find((entry) => entry.id === agentId);
  const canSend = useCapabilities().data?.assistant ?? true;
  const conversation = useConversation(agent?.conversationId);
  const [menuOpen, setMenuOpen] = useState(false);

  if (agents.isError) {
    return (
      <PanelFrame bar={<PanelBar title={titleText(t.agents.loadFailed)} />}>
        <EmptyState title={t.agents.loadFailed} description={agents.error.message} />
      </PanelFrame>
    );
  }
  if (!agent) {
    return (
      <PanelFrame bar={<PanelBar title={titleText('')} />}>
        {agents.data ? (
          <EmptyState
            title={t.agents.notFound}
            description={t.agents.notFoundDescription}
            action={{ label: t.agents.back, onPress: () => showPage('home') }}
          />
        ) : (
          <Loading />
        )}
      </PanelFrame>
    );
  }

  // A conversation starts with the first message: until then it has none, and is not an error.
  const notStarted =
    conversation.error instanceof ApiError && conversation.error.status === NOT_FOUND;
  const title = (
    <View style={styles.titleRow}>
      <AgentMascot look={agent} size={30} thinking={agent.running} />
      {titleText(agent.name)}
    </View>
  );
  const menu = (
    <>
      <Pressable
        onPress={() => setMenuOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={t.agents.actionsFor(agent.name)}
        hitSlop={8}
        style={styles.menu}
      >
        <DotsThreeVerticalIcon size={22} color={colors.text} weight="bold" />
      </Pressable>
      <AgentActionsSheet agent={agent} visible={menuOpen} onClose={() => setMenuOpen(false)} />
    </>
  );

  const body =
    conversation.isError && !notStarted ? (
      <EmptyState title={t.conversations.loadFailed} description={conversation.error.message} />
    ) : !conversation.data && !notStarted ? (
      <Loading />
    ) : (
      <ConversationChat
        conversationId={agent.conversationId}
        conversation={notStarted ? undefined : conversation.data}
        placeholder={t.agents.placeholder(agent.name)}
        agentId={agent.id}
        messageId={messageId}
        canSend={canSend}
        onStarted={() => undefined}
        intro={
          <ChatIntro
            canSend={canSend}
            mascot={<AgentMascot look={agent} size={96} label={agent.name} />}
            title={agent.name}
            body={t.agents.intro(agent.name)}
          />
        }
      />
    );
  return <PanelFrame bar={<PanelBar title={title} menu={menu} />}>{body}</PanelFrame>;
}

/** An Artemis conversation (not an agent's), the version shown, at the message it was opened at. */
function ConversationPanel({
  conversationId,
  messageId,
}: {
  conversationId: string;
  messageId?: string;
}) {
  const t = useMessages();
  const shared = useSharedMessages();
  const canSend = useCapabilities().data?.assistant ?? true;
  const conversation = useConversation(conversationId);
  // The answer started on the screen before (a new conversation) streams on while this one loads.
  useKeepTurn(conversationId);
  const data = conversation.data;

  if (conversation.isError) {
    const notFound =
      conversation.error instanceof ApiError && conversation.error.status === NOT_FOUND;
    return (
      <PanelFrame bar={<PanelBar title={titleText(t.conversations.untitled)} />}>
        <EmptyState
          title={notFound ? t.conversations.notFound : t.conversations.loadFailed}
          description={notFound ? t.conversations.notFoundDescription : conversation.error.message}
          action={
            notFound
              ? {
                  label: t.conversations.startNew,
                  onPress: () => openPanel({ kind: 'new', session: String(Date.now()) }),
                }
              : { label: shared.common.retry, onPress: () => void conversation.refetch() }
          }
        />
      </PanelFrame>
    );
  }
  if (!data) {
    return (
      <PanelFrame bar={<PanelBar title={titleText('')} />}>
        <Loading label={shared.common.loading} />
      </PanelFrame>
    );
  }
  return (
    <PanelFrame
      bar={
        <PanelBar
          title={titleText(data.title ?? t.conversations.untitled)}
          menu={<ConversationMenuButton conversation={data} />}
        />
      }
    >
      <ConversationChat
        conversationId={conversationId}
        conversation={data}
        agentId={data.agentId ?? undefined}
        messageId={messageId}
        canSend={canSend}
        onStarted={() => undefined}
        intro={<ChatIntro canSend={canSend} />}
      />
    </PanelFrame>
  );
}

/** A new Artemis conversation: its first message starts it, and the panel then shows it. */
function NewPanel() {
  const t = useMessages();
  const canSend = useCapabilities().data?.assistant ?? true;
  return (
    <PanelFrame bar={<PanelBar title={titleText(t.layout.newConversation)} />}>
      <ConversationChat
        canSend={canSend}
        onStarted={(conversationId) => openPanel({ kind: 'conversation', conversationId })}
        intro={<ChatIntro canSend={canSend} />}
      />
    </PanelFrame>
  );
}

/** The panel on the right: what the target shows, keyed by it so a new target starts afresh. */
export function PanelPane({ target }: { target: PanelTarget | null }) {
  const colors = useColors();
  if (target === null) return <View style={{ flex: 1, backgroundColor: colors.background }} />;
  if (target.kind === 'agent') {
    return (
      <AgentPanel
        key={`agent:${target.agentId}`}
        agentId={target.agentId}
        messageId={target.messageId}
      />
    );
  }
  if (target.kind === 'conversation') {
    return (
      <ConversationPanel
        key={`conversation:${target.conversationId}`}
        conversationId={target.conversationId}
        messageId={target.messageId}
      />
    );
  }
  return <NewPanel key={`new:${target.session}`} />;
}

const styles = StyleSheet.create({
  frame: { flex: 1 },
  content: { flex: 1, minHeight: 0 },
  title: { fontSize: 22, fontWeight: '500', flexShrink: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: '100%' },
  menu: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', marginRight: 4 },
});
