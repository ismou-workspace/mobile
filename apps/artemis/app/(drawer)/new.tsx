import type { TemporaryMode } from '@ismou-workspace/artemis-contracts';
import { useCapabilities } from '@ismou-workspace/artemis-contracts/client';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useLayoutEffect, useState } from 'react';
import { ChatIntro } from '@/chat/chat-intro';
import { ConversationChat } from '@/chat/conversation-chat';
import { useProjectOf } from '@/chat/conversation-title';
import { TemporaryChatButton, TemporaryChatTitle } from '@/chat/temporary-chat';
import { conversationHref } from '@/drawer/routes';
import { useMessages } from '@/translations';

/**
 * A new conversation: its first message starts it, kept, in a project, or temporary. `session`
 * changes each time a new conversation is asked for, giving a fresh one even on this screen;
 * `projectId` opens it in that project.
 */
export default function NewConversationScreen() {
  const { session, projectId } = useLocalSearchParams<{ session?: string; projectId?: string }>();
  return (
    <NewConversation key={`${session ?? ''}:${projectId ?? ''}`} initialProjectId={projectId} />
  );
}

function NewConversation({ initialProjectId }: { initialProjectId: string | undefined }) {
  const t = useMessages();
  const navigation = useNavigation();
  const router = useRouter();
  // Until Artemis says otherwise, it can answer: the composer doesn't flicker on.
  const canSend = useCapabilities().data?.assistant ?? true;
  const [temporary, setTemporary] = useState<TemporaryMode>();
  const [projectId, setProjectId] = useState(initialProjectId);
  // Only a project that still exists is used: one deleted meanwhile is never sent.
  const project = useProjectOf(projectId);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: temporary ? t.chat.temporary.title : t.layout.newConversation,
      headerTitle: temporary ? () => <TemporaryChatTitle mode={temporary} /> : undefined,
      headerRight: canSend
        ? () => <TemporaryChatButton mode={temporary} onModeChange={setTemporary} />
        : undefined,
    });
  }, [navigation, temporary, canSend, t]);

  return (
    <ConversationChat
      canSend={canSend}
      project={project}
      temporary={temporary}
      onStarted={(conversationId) => router.replace(conversationHref(conversationId))}
      intro={
        <ChatIntro
          canSend={canSend}
          project={temporary ? undefined : project}
          onProjectChange={setProjectId}
          temporary={temporary}
        />
      }
    />
  );
}
