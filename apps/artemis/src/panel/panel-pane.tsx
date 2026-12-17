import { ApiError } from '@ismou-workspace/app-client';
import {
  useCapabilities,
  useConversation,
  useKeepTurn,
} from '@ismou-workspace/artemis-contracts/client';
import {
  BarButton,
  EmptyState,
  Loading,
  StatusLine,
  Text,
  TopBar,
  useColors,
} from '@ismou-workspace/mobile-ui';
import { useSharedMessages } from '@ismou-workspace/translations/react';
import { CaretLeftIcon } from 'phosphor-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { ChatIntro } from '@/chat/chat-intro';
import { ConversationMenuButton } from '@/chat/conversation-actions-sheet';
import { ConversationChat } from '@/chat/conversation-chat';
import { useMainRunning } from '@/chat/use-main-running';
import { useStatusLine } from '@/chat/use-status-line';
import { openPanel, type PanelTarget, showPage } from '@/spatial/store';
import { useMessages } from '@/translations';

const NOT_FOUND = 404;

/** The panel's top bar: back to the home, its title (and under it, what the assistant does), its menu. */
function PanelBar({
  title,
  status,
  menu,
}: {
  title: ReactNode;
  /** What the assistant is doing now, while its answer is written. */
  status?: string;
  menu?: ReactNode;
}) {
  const colors = useColors();
  const t = useMessages();
  return (
    <TopBar
      options={{
        headerTitle: () => title,
        headerSubtitle: status ? <StatusLine pulsing>{status}</StatusLine> : undefined,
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

/**
 * A side chat, the version shown, at the message it was opened at. A chat not started yet is not
 * held: its first message starts it, under its id.
 */
function ConversationPanel({
  conversationId,
  messageId,
  mainRunning,
}: {
  conversationId: string;
  messageId?: string;
  mainRunning: boolean;
}) {
  const t = useMessages();
  const shared = useSharedMessages();
  const canSend = useCapabilities().data?.assistant ?? true;
  const conversation = useConversation(conversationId);
  // The answer started on the screen before (a new chat) streams on while this one loads.
  useKeepTurn(conversationId);
  const notStarted =
    conversation.error instanceof ApiError && conversation.error.status === NOT_FOUND;
  const data = conversation.data;
  const status = useStatusLine(conversationId, data);

  if (conversation.isError && !notStarted) {
    return (
      <PanelFrame bar={<PanelBar title={titleText(t.conversations.untitled)} />}>
        <EmptyState
          title={t.conversations.loadFailed}
          description={conversation.error.message}
          action={{ label: shared.common.retry, onPress: () => void conversation.refetch() }}
        />
      </PanelFrame>
    );
  }
  if (!data && !notStarted) {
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
          title={titleText(data?.title ?? t.conversations.untitled)}
          status={status}
          menu={data ? <ConversationMenuButton conversation={data} /> : undefined}
        />
      }
    >
      <ConversationChat
        conversationId={conversationId}
        conversation={data}
        messageId={messageId}
        canSend={canSend}
        onStarted={showStarted}
        mainRunning={mainRunning}
        intro={<ChatIntro canSend={canSend} />}
      />
    </PanelFrame>
  );
}

/** Shows a side chat a question started (from the panel), in the panel. */
function showStarted(conversationId: string) {
  openPanel({ kind: 'conversation', conversationId });
}

/** A new side chat: its first message starts it, and the panel then shows it. */
function NewPanel({ mainRunning }: { mainRunning: boolean }) {
  const t = useMessages();
  const canSend = useCapabilities().data?.assistant ?? true;
  return (
    <PanelFrame bar={<PanelBar title={titleText(t.chats.new)} />}>
      <ConversationChat
        canSend={canSend}
        onStarted={showStarted}
        mainRunning={mainRunning}
        intro={<ChatIntro canSend={canSend} />}
      />
    </PanelFrame>
  );
}

/** The panel on the right: what the target shows, keyed by it so a new target starts afresh. */
export function PanelPane({ target }: { target: PanelTarget | null }) {
  const colors = useColors();
  // While the main chat writes its answer, what the panel sends starts a side chat of its own.
  const mainRunning = useMainRunning();
  if (target === null) return <View style={{ flex: 1, backgroundColor: colors.background }} />;
  if (target.kind === 'conversation') {
    return (
      <ConversationPanel
        key={`conversation:${target.conversationId}`}
        conversationId={target.conversationId}
        messageId={target.messageId}
        mainRunning={mainRunning}
      />
    );
  }
  return <NewPanel key={`new:${target.session}`} mainRunning={mainRunning} />;
}

const styles = StyleSheet.create({
  frame: { flex: 1 },
  content: { flex: 1, minHeight: 0 },
  title: { fontSize: 22, fontWeight: '500', flexShrink: 1 },
});
