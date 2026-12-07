import {
  type Conversation,
  DEFAULT_EFFORT,
  type Effort,
  LONG_PROMPT_TOKENS,
  type Message,
  type TemporaryMode,
  type TurnInput,
} from '@ismou-workspace/artemis-contracts';
import {
  Alert,
  ChatThread,
  IconButton,
  Info,
  Stack,
  WarningCircle,
  X,
} from '@ismou-workspace/mobile-ui';
import { useMutation } from '@tanstack/react-query';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { selectBranch, startTurn, stopTurn } from '../../api/artemis';
import { usePreferences, useRefreshConversation, useStoreConversation } from '../../api/queries';
import { texts } from '../../texts';
import { AssistantMessageView } from './assistant-message';
import { type ComposedMessage, MessageComposer } from './message-composer';
import { PersonMessageView } from './person-message';
import { TemporaryChatNote, useKeepAlive } from './temporary-chat';
import { useAttachments } from './use-attachments';
import { useTurnEvents } from './use-turn-events';

const t = texts.chat;

/** How long a message opened from the search stays marked. */
const FOCUS_MS = 2000;

/** The conversations whose "long conversation" note was dismissed, while the app runs. */
const dismissedLongNotes = new Set<string>();

/**
 * Says, discreetly, that the conversation grew long enough to cost more: the prompt of its latest
 * answer passed `LONG_PROMPT_TOKENS`.
 */
function LongConversationNote({ conversation }: { conversation: Conversation }) {
  const [dismissed, setDismissed] = useState(() => dismissedLongNotes.has(conversation.id));
  const latest = conversation.messages.findLast((message) => message.author === 'assistant');
  const promptTokens = latest?.author === 'assistant' ? latest.promptTokens : null;
  if (dismissed || promptTokens === null || promptTokens <= LONG_PROMPT_TOKENS) return null;
  return (
    <Alert
      icon={Info}
      title={t.longConversation}
      action={
        <IconButton
          icon={X}
          label={texts.phone.dismiss}
          size="sm"
          onPress={() => {
            dismissedLongNotes.add(conversation.id);
            setDismissed(true);
          }}
        />
      }
    />
  );
}

/**
 * The message the conversation was opened at (from the search): shown (its version, when another
 * one shows and nothing is being written), brought into view and marked for a moment.
 */
function useMessageFocus(
  conversation: Conversation | undefined,
  wanted: string | undefined,
  running: boolean,
  showVersion: (messageId: string) => void,
): string | undefined {
  const [focused, setFocused] = useState<string>();
  const handled = useRef<string>(undefined);
  const triedVersion = useRef<string>(undefined);

  useEffect(() => {
    if (!wanted || !conversation || handled.current === wanted) return;
    if (conversation.messages.some((message) => message.id === wanted)) {
      handled.current = wanted;
      setFocused(wanted);
      return;
    }
    // On another version: show it, or else the conversation as it is.
    if (triedVersion.current === wanted || running) {
      handled.current = wanted;
      return;
    }
    triedVersion.current = wanted;
    showVersion(wanted);
  }, [wanted, conversation, running, showVersion]);

  useEffect(() => {
    if (!focused) return;
    const done = setTimeout(() => setFocused(undefined), FOCUS_MS);
    return () => clearTimeout(done);
  }, [focused]);

  return focused;
}

export type ConversationChatProps = {
  /** The conversation; none for a new one, which its first message starts. */
  conversation?: Conversation;
  /** Shown before the first message. */
  intro?: ReactNode;
  /** A new conversation: the project it starts in. */
  projectId?: string;
  /** A new conversation: how it is temporary, if it is. */
  temporary?: TemporaryMode;
  /** Claude is set up: messages can be sent. */
  canSend: boolean;
  /** The message to bring into view (opened from the search). */
  focusMessageId?: string;
  /** A new conversation started: its id, to show it. */
  onStarted?: (conversationId: string) => void;
};

/**
 * A conversation and its composer: the version shown, the answer being written as it is written,
 * and what can be done with each message (copy, edit, write again, other versions).
 */
export function ConversationChat({
  conversation,
  intro,
  projectId,
  temporary,
  canSend,
  focusMessageId,
  onStarted,
}: ConversationChatProps) {
  const conversationId = conversation?.id;
  const messages = conversation?.messages ?? [];
  const last = messages.at(-1);
  const running = last?.author === 'assistant' && last.status === 'running';

  const preferences = usePreferences();
  const [pickedEffort, setPickedEffort] = useState<Effort>();
  // The effort of the latest answer, then the account's; the one the person picks from then on.
  const lastEffort = messages.findLast((message) => message.author === 'assistant')?.effort;
  const effort = pickedEffort ?? lastEffort ?? preferences.data?.effort ?? DEFAULT_EFFORT;

  const refresh = useRefreshConversation();
  const store = useStoreConversation();
  const attachments = useAttachments();
  const send = useMutation({
    mutationFn: (input: TurnInput) => startTurn(conversationId, input),
    onSuccess: async (started) => {
      if (conversationId === undefined) onStarted?.(started.conversationId);
      await refresh(started.conversationId);
    },
  });
  const stop = useMutation({
    mutationFn: stopTurn,
    onSuccess: (_result, id) => refresh(id),
  });
  const version = useMutation({
    mutationFn: (messageId: string) => selectBranch(conversationId ?? '', messageId),
    onSuccess: store,
  });
  const liveParts = useTurnEvents(conversationId, running);
  const busy = running || send.isPending || version.isPending;
  useKeepAlive(conversationId, conversation?.temporary != null);
  const showVersion = version.mutate;
  const focused = useMessageFocus(conversation, focusMessageId, running, showVersion);

  const fresh = conversationId === undefined;
  const sendMessage = ({ text, fileIds }: ComposedMessage) =>
    send.mutate({
      kind: 'message',
      parentId: last?.id ?? null,
      text,
      fileIds,
      effort: pickedEffort,
      projectId: fresh ? projectId : undefined,
      temporary: fresh ? temporary : undefined,
    });

  const failure = send.error ?? stop.error ?? version.error;

  return (
    <ChatThread<Message>
      items={messages}
      keyOf={(message) => message.id}
      focusKey={focused}
      intro={intro}
      note={
        failure || conversation ? (
          <Stack gap="sm">
            {failure ? (
              <Alert
                tone="danger"
                icon={WarningCircle}
                title={t.sendFailed}
                description={failure.message}
              />
            ) : null}
            {conversation?.temporary ? <TemporaryChatNote mode={conversation.temporary} /> : null}
            {conversation ? (
              <LongConversationNote key={conversation.id} conversation={conversation} />
            ) : null}
          </Stack>
        ) : undefined
      }
      composer={
        <MessageComposer
          attachments={attachments}
          effort={effort}
          onEffortChange={setPickedEffort}
          running={running}
          onSend={sendMessage}
          onStop={() => {
            if (conversationId) stop.mutate(conversationId);
          }}
          disabled={!canSend || send.isPending}
          autoFocus={fresh}
        />
      }
      renderItem={(message, index) => {
        const latest = index === messages.length - 1;
        return message.author === 'person' ? (
          <PersonMessageView
            message={message}
            focused={message.id === focused}
            busy={busy || !canSend}
            onSelectVersion={showVersion}
            onEdit={(text) =>
              send
                .mutateAsync({
                  kind: 'message',
                  parentId: message.parentId,
                  text,
                  fileIds: message.files.map((file) => file.id),
                  effort: pickedEffort,
                })
                .catch(() => undefined)
            }
          />
        ) : (
          <AssistantMessageView
            message={message}
            parts={latest && liveParts ? liveParts : message.parts}
            latest={latest}
            focused={message.id === focused}
            busy={busy || !canSend}
            onSelectVersion={showVersion}
            onRetry={() =>
              send.mutate({ kind: 'retry', messageId: message.id, effort: pickedEffort })
            }
          />
        );
      }}
    />
  );
}
