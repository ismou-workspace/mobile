import type {
  ArtemisUIMessage,
  Conversation,
  Project,
  TemporaryMode,
  TurnInput,
} from '@ismou-workspace/artemis-contracts';
import {
  attachedEntitiesOf,
  attachedFilesOf,
  fileIdOf,
  isRunning,
  textOf,
  useAttachments,
  useEntityAttachments,
  useSelectBranch,
  useSendTurn,
  useStopTurn,
  useTurn,
} from '@ismou-workspace/artemis-contracts/client';
import { notify, useColors } from '@ismou-workspace/mobile-ui';
import { type ReactNode, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AssistantMessage } from '@/answers/assistant-message';
import { useMessages } from '@/translations';
import { ChatNotes } from './chat-notes';
import { type ComposedMessage, Composer, type Editing, editTint } from './composer';
import { MessageSheet } from './message-sheet';
import { MessageVersions } from './message-versions';
import { PersonMessage } from './person-message';
import { useKeepAlive } from './temporary-chat';
import { Thread } from './thread';
import { useMessageFocus } from './use-message-focus';

/** A message of the person sent again, its text edited: a new version, with what it carried. */
function editOf(message: ArtemisUIMessage, text: string): TurnInput {
  return {
    kind: 'message',
    parentId: message.metadata?.parentId ?? null,
    text,
    fileIds: attachedFilesOf(message.parts).flatMap((file) => fileIdOf(file.url) ?? []),
    entities: attachedEntitiesOf(message.parts).map(({ type, providerId, ownerId, id, via }) => ({
      type,
      providerId,
      ownerId,
      id,
      via,
    })),
  };
}

export interface ConversationChatProps {
  /** The conversation; none for a new one, which its first message starts. */
  conversation?: Conversation;
  /** Shown before the first message. */
  intro: ReactNode;
  /** A new conversation: the project it starts in. */
  project?: Project;
  /** A new conversation: how it is temporary, if it is. */
  temporary?: TemporaryMode;
  /** Claude is set up: messages can be sent. */
  canSend: boolean;
  /** A new conversation started: the screen moves to it. */
  onStarted: (conversationId: string) => void;
}

/**
 * A conversation and its composer: the version shown, the answer being written as it is written
 * (joined when the conversation shows one under way), and what can be done with each message (a
 * long press: copy, edit, write again, other versions). No effort is sent: the conversation's
 * goes on, else the person's.
 */
export function ConversationChat({
  conversation,
  intro,
  project,
  temporary,
  canSend,
  onStarted,
}: ConversationChatProps) {
  const t = useMessages();
  const conversationId = conversation?.id;
  const kept = conversation?.messages ?? [];
  // The answer being written shows as it is written, in its place.
  const { running, answer } = useTurn(conversationId, isRunning(kept.at(-1)));
  const messages = answer
    ? kept.some((message) => message.id === answer.id)
      ? kept.map((message) => (message.id === answer.id ? answer : message))
      : [...kept, answer]
    : kept;
  const last = messages.at(-1);

  const attachments = useAttachments();
  const entities = useEntityAttachments();
  // A temporary chat that knows nothing of the person reaches none of their entities.
  const personal = (conversation?.temporary ?? temporary) !== 'unpersonalized';
  const send = useSendTurn(conversationId, onStarted);
  const stop = useStopTurn();
  const selectBranch = useSelectBranch();
  const busy = running || send.isPending;
  useKeepAlive(conversationId, conversation?.temporary != null);
  // Opened from the search at one of its messages: that one, marked a moment.
  const focused = useMessageFocus(conversation, running);
  const colors = useColors();

  const [editing, setEditing] = useState<Editing | null>(null);
  // The message whose options are open; kept while its sheet slides away.
  const [sheetFor, setSheetFor] = useState<ArtemisUIMessage | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const failed = (title: string) => (error: unknown) =>
    notify(error instanceof Error && error.message ? `${title}: ${error.message}` : title);
  const start = (input: TurnInput) => send.mutate(input, { onError: failed(t.chat.sendFailed) });
  const showVersion = (messageId: string) => {
    if (conversationId) {
      selectBranch.mutate({ conversationId, messageId }, { onError: failed(t.chat.sendFailed) });
    }
  };
  const fresh = conversationId === undefined;
  const sendMessage = ({ text, fileIds, entities: attached }: ComposedMessage) =>
    start({
      kind: 'message',
      parentId: last?.id ?? null,
      text,
      fileIds,
      entities: personal ? attached : [],
      projectId: fresh && !temporary ? project?.id : undefined,
      temporary: fresh ? temporary : undefined,
    });

  const composer = (
    <Composer
      attachments={attachments}
      entities={entities}
      entitiesAllowed={personal}
      running={running}
      onSend={sendMessage}
      onStop={() => {
        if (conversationId) stop.mutate(conversationId, { onError: failed(t.chat.sendFailed) });
      }}
      disabled={!canSend || send.isPending}
      editing={editing}
      onEditCancel={() => setEditing(null)}
      onEditSend={(text) => {
        const message = messages.find((candidate) => candidate.id === editing?.messageId);
        setEditing(null);
        if (message) start(editOf(message, text));
      }}
    />
  );

  return (
    <>
      <Thread
        messages={messages}
        conversationKey={conversationId ?? 'new'}
        focusedId={editing?.messageId ?? focused}
        intro={intro}
        footer={conversation ? <ChatNotes conversation={conversation} /> : null}
        composer={composer}
        renderMessage={(message, index) => {
          const latest = index === messages.length - 1;
          const rowStyle = [
            styles.message,
            message.id === focused && [
              styles.focused,
              { backgroundColor: editTint(colors.accent) },
            ],
          ];
          const openSheet = () => {
            setSheetFor(message);
            setSheetOpen(true);
          };
          return message.role === 'user' ? (
            <View style={rowStyle}>
              <PersonMessage
                message={message}
                edited={editing?.messageId === message.id}
                onLongPress={openSheet}
              />
              <MessageVersions
                message={message}
                align="end"
                disabled={busy}
                onSelect={showVersion}
              />
            </View>
          ) : (
            <View style={rowStyle}>
              <AssistantMessage
                conversationId={conversationId ?? ''}
                message={message}
                latest={latest}
                onLongPress={openSheet}
              />
              {isRunning(message) ? null : (
                <MessageVersions
                  message={message}
                  align="start"
                  disabled={busy}
                  onSelect={showVersion}
                />
              )}
            </View>
          );
        }}
      />
      {sheetFor ? (
        <MessageSheet
          message={sheetFor}
          visible={sheetOpen}
          busy={busy || !canSend}
          onClose={() => setSheetOpen(false)}
          onEdit={() => setEditing({ messageId: sheetFor.id, text: textOf(sheetFor.parts) })}
          onRetry={() => start({ kind: 'retry', messageId: sheetFor.id })}
          onSelectVersion={showVersion}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  message: { gap: 6 },
  // A message opened from the search, marked a moment.
  focused: { borderRadius: 14, margin: -8, padding: 8 },
});
