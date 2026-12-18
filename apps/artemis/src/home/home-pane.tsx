import {
  useCapabilities,
  useConversation,
  useKeepTurn,
  useMainConversation,
} from '@ismou-workspace/artemis-contracts/client';
import { BarBubble, BubbleBar, EmptyState, Loading, useColors } from '@ismou-workspace/mobile-ui';
import { useSharedMessages } from '@ismou-workspace/translations/react';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { GearSixIcon, ListIcon } from 'phosphor-react-native';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArtemisEmblem } from '@/brand/artemis-mark';
import { ChatIntro } from '@/chat/chat-intro';
import { ConversationChat } from '@/chat/conversation-chat';
import { useMainRunning } from '@/chat/use-main-running';
import { useStatusLine } from '@/chat/use-status-line';
import { showPage } from '@/spatial/store';
import { useMessages } from '@/translations';

/** How far the messages fade under the bar, below the status bar. */
const FADE_BELOW_STATUS_BAR = 110;
/** The room the bar takes below the status bar: the emblem's mascot and name bubble, with the status. */
const BAR_ROOM = 112;

/**
 * Artemis's main chat, the home's: the conversation its panel writes in too, created empty on first
 * read. Without Melious, the server holds none yet: the home says what is missing instead.
 */
function MainChat() {
  const t = useMessages();
  const insets = useSafeAreaInsets();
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
      topRoom={insets.top + BAR_ROOM}
    />
  );
}

/**
 * The home: the main chat, under a bar of two round bubbles (the sidebar's, the settings') and the
 * assistant's mascot centred over them. The messages fade out under the bar's top.
 */
export function HomePane() {
  const colors = useColors();
  const t = useMessages();
  const shared = useSharedMessages();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const main = useMainConversation();
  const mainConversation = useConversation(main.data?.id);
  const status = useStatusLine(main.data?.id, mainConversation.data ?? main.data);
  const running = useMainRunning();
  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <MainChat />
      <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
        <LinearGradient
          pointerEvents="none"
          colors={[colors.background, `${colors.background}00`]}
          style={[styles.fade, { height: insets.top + FADE_BELOW_STATUS_BAR }]}
        />
        <BubbleBar
          start={
            <BarBubble
              label={shared.ui.appFrame.openNavigation}
              onPress={() => showPage('sidebar')}
            >
              <ListIcon size={22} color={colors.text} />
            </BarBubble>
          }
          end={
            <BarBubble label={t.layout.settings} onPress={() => router.push('/settings')}>
              <GearSixIcon size={22} color={colors.text} />
            </BarBubble>
          }
          emblem={<ArtemisEmblem active={running} status={status} />}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  fade: { position: 'absolute', top: 0, left: 0, right: 0 },
});
