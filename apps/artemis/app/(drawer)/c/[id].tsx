import { ApiError } from '@ismou-workspace/app-client';
import {
  useCapabilities,
  useConversation,
  useKeepTurn,
} from '@ismou-workspace/artemis-contracts/client';
import { EmptyState, Loading } from '@ismou-workspace/mobile-ui';
import { useSharedMessages } from '@ismou-workspace/translations/react';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useLayoutEffect } from 'react';
import { ChatIntro } from '@/chat/chat-intro';
import { ConversationChat } from '@/chat/conversation-chat';
import { ConversationMenuButton, ConversationTitle } from '@/chat/conversation-title';
import { TemporaryChatTitle } from '@/chat/temporary-chat';
import { newConversationHref } from '@/drawer/routes';
import { useMessages } from '@/translations';

const NOT_FOUND = 404;

/** One conversation, the version shown: another conversation starts afresh. */
export default function ConversationScreen() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  return <ConversationContent key={id} conversationId={id} />;
}

function ConversationContent({ conversationId }: { conversationId: string }) {
  const t = useMessages();
  const shared = useSharedMessages();
  const navigation = useNavigation();
  const router = useRouter();
  const conversation = useConversation(conversationId);
  // The answer started on the screen before (a new conversation) streams on while this one loads.
  useKeepTurn(conversationId);
  const canSend = useCapabilities().data?.assistant ?? true;
  const data = conversation.data;

  useLayoutEffect(() => {
    if (!data) return;
    navigation.setOptions({
      title: data.title ?? t.conversations.untitled,
      headerTitle: () =>
        data.temporary ? (
          <TemporaryChatTitle mode={data.temporary} />
        ) : (
          <ConversationTitle conversation={data} />
        ),
      // A temporary conversation is never renamed nor moved: it goes by itself.
      headerRight: data.temporary
        ? undefined
        : () => <ConversationMenuButton conversation={data} />,
    });
  }, [navigation, data, t]);

  if (conversation.isError) {
    const notFound =
      conversation.error instanceof ApiError && conversation.error.status === NOT_FOUND;
    return (
      <EmptyState
        title={notFound ? t.conversations.notFound : t.conversations.loadFailed}
        description={notFound ? t.conversations.notFoundDescription : conversation.error.message}
        action={
          notFound
            ? {
                label: t.conversations.startNew,
                onPress: () => router.replace(newConversationHref()),
              }
            : { label: shared.common.retry, onPress: () => void conversation.refetch() }
        }
      />
    );
  }
  if (!data) return <Loading label={shared.common.loading} />;
  return (
    <ConversationChat
      conversation={data}
      canSend={canSend}
      onStarted={() => undefined}
      intro={<ChatIntro canSend={canSend} />}
    />
  );
}
