import {
  useCapabilities,
  useConversation,
  useKeepTurn,
  useMainConversation,
} from '@ismou-workspace/artemis-contracts/client';
import {
  BarButton,
  EmptyState,
  Loading,
  StatusLine,
  TopBar,
  useColors,
} from '@ismou-workspace/mobile-ui';
import { useSharedMessages } from '@ismou-workspace/translations/react';
import { ListIcon } from 'phosphor-react-native';
import { StyleSheet, View } from 'react-native';
import { ChatIntro } from '@/chat/chat-intro';
import { ConversationChat } from '@/chat/conversation-chat';
import { useStatusLine } from '@/chat/use-status-line';
import { showPage } from '@/spatial/store';
import { useMessages } from '@/translations';

/**
 * Artemis's main chat, the home's: the conversation its panel writes in too, created empty on first
 * read. Without Melious, the server holds none yet: the home says what is missing instead.
 */
function MainChat() {
  const t = useMessages();
  const shared = useSharedMessages();
  const canSend = useCapabilities().data?.assistant ?? true;
  const main = useMainConversation();
  const conversation = useConversation(main.data?.id);
  // The answer started on the panel before streams on while this loads.
  useKeepTurn(main.data?.id);

  if (main.isError && !canSend) return <ChatIntro canSend={false} />;
  if (main.isError) {
    return (
      <EmptyState
        title={t.conversations.loadFailed}
        description={main.error.message}
        action={{ label: shared.common.retry, onPress: () => void main.refetch() }}
      />
    );
  }
  if (!main.data) return <Loading label={shared.common.loading} />;
  return (
    <ConversationChat
      conversationId={main.data.id}
      conversation={conversation.data ?? main.data}
      intro={<ChatIntro canSend={canSend} />}
      placeholder={t.chat.placeholder}
      canSend={canSend}
      onStarted={() => undefined}
    />
  );
}

/** The home: Artemis's top bar (its sidebar opens from it), then its main chat. */
export function HomePane() {
  const colors = useColors();
  const t = useMessages();
  const shared = useSharedMessages();
  const main = useMainConversation();
  const mainConversation = useConversation(main.data?.id);
  const status = useStatusLine(main.data?.id, mainConversation.data ?? main.data);
  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <TopBar
        options={{
          title: t.layout.appName,
          headerSubtitle: status ? <StatusLine pulsing>{status}</StatusLine> : undefined,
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
      <MainChat />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
