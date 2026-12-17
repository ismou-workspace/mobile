import type { ArtemisUIMessage, Conversation, TurnInput } from '@ismou-workspace/artemis-contracts';
import {
  attachedEntitiesOf,
  attachedFilesOf,
  fileIdOf,
  filesOf,
  isRunning,
  reactionOf,
  textOf,
  useAttachments,
  useEntityAttachments,
  useSelectBranch,
  useSendTurn,
  useStopTurn,
  useTurn,
} from '@ismou-workspace/artemis-contracts/client';
import { notify, Text, useColors } from '@ismou-workspace/mobile-ui';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AssistantMessage } from '@/answers/assistant-message';
import { useMessages } from '@/translations';
import { type ComposedMessage, Composer, type Editing, editTint } from './composer';
import { MessageSheet } from './message-sheet';
import { MessageVersions } from './message-versions';
import { type PendingSteer, steerTextsOf, unarrivedSteers } from './pending-steers';
import { PersonBubble, PersonMessage } from './person-message';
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
  /**
   * The conversation's id: the one a side chat has from the start, even before its first message.
   * None for a new side chat, which its first message starts.
   */
  conversationId?: string;
  /** The conversation, once it has messages. */
  conversation?: Conversation;
  /** Shown before the first message. */
  intro: ReactNode;
  /** What the composer says it is for. */
  placeholder?: string;
  /** A message of the conversation to bring into view, marked a moment (from the search). */
  messageId?: string;
  /** Artemis is set up: messages can be sent. */
  canSend: boolean;
  /** A new conversation started: its id. */
  onStarted: (conversationId: string) => void;
  /**
   * In the panel: the main chat is writing its answer, so a question is not a steer into this
   * conversation but a new side chat of its own, started by the question and shown in the panel.
   */
  mainRunning?: boolean;
}

/**
 * A conversation and its composer: the version shown, the answer being written as it is written
 * (joined when the conversation shows one under way), and what can be done with each message (a
 * long press: copy, edit, write again, other versions). No effort is sent: the conversation's
 * goes on, else the person's.
 */
export function ConversationChat({
  conversationId,
  conversation,
  intro,
  placeholder,
  messageId,
  canSend,
  onStarted,
  mainRunning = false,
}: ConversationChatProps) {
  const t = useMessages();
  const kept = conversation?.messages ?? [];
  // The answer being written shows as it is written, in its place.
  const { running, answer } = useTurn(conversationId, isRunning(kept.at(-1)));
  const messages = answer
    ? kept.some((message) => message.id === answer.id)
      ? kept.map((message) => (message.id === answer.id ? answer : message))
      : [...kept, answer]
    : kept;
  const last = messages.at(-1);
  // An answer that is only a reaction leaves no message: the reaction shows on the person's.
  const reactions = new Map<string, string>();
  for (const message of messages) {
    const answered = message.metadata?.parentId;
    const emoji = message.role === 'assistant' ? reactionOf(message.parts) : undefined;
    if (answered && emoji) reactions.set(answered, emoji);
  }
  const shown = messages.filter(
    (message) =>
      !(
        message.role === 'assistant' &&
        message.metadata?.status === 'complete' &&
        reactionOf(message.parts) &&
        textOf(message.parts) === '' &&
        filesOf(message.parts).size === 0
      ),
  );

  const attachments = useAttachments();
  const entities = useEntityAttachments();
  const send = useSendTurn(conversationId, onStarted);
  // A question asked while the main chat writes its answer starts a side chat (no id until sent).
  const sendSide = useSendTurn(undefined, onStarted);
  const stop = useStopTurn();
  const selectBranch = useSelectBranch();
  const busy = running || send.isPending || sendSide.isPending;
  // Opened from the search at one of its messages: that one, marked a moment.
  const focused = useMessageFocus(conversation, running, messageId);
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
  // What is sent while the answer is written: a steer, shown after the answer until the answer
  // takes it in (its `data-steer` part). Nothing is pending once no answer is written.
  const [pendingSteers, setPendingSteers] = useState<PendingSteer[]>([]);
  const steerCount = useRef(0);
  useEffect(() => {
    if (!running) setPendingSteers([]);
  }, [running]);
  const awaitingSteers = unarrivedSteers(pendingSteers, steerTextsOf(answer?.parts ?? []));
  const sendSteer = ({ text, fileIds, entities: attached }: ComposedMessage) => {
    steerCount.current += 1;
    const steer: PendingSteer = { key: `steer-${steerCount.current}`, text };
    if (text !== '') setPendingSteers((list) => [...list, steer]);
    send.mutate(
      { kind: 'steer', text, fileIds, entities: attached },
      {
        onError: (error) => {
          setPendingSteers((list) => list.filter((pending) => pending.key !== steer.key));
          failed(t.chat.sendFailed)(error);
        },
      },
    );
  };
  const sendMessage = (composed: ComposedMessage) => {
    if (mainRunning) {
      const { text, fileIds, entities: attached } = composed;
      sendSide.mutate(
        { kind: 'message', parentId: null, text, fileIds, entities: attached },
        { onError: failed(t.chat.sendFailed) },
      );
      return;
    }
    if (running) {
      sendSteer(composed);
      return;
    }
    const { text, fileIds, entities: attached } = composed;
    start({
      kind: 'message',
      parentId: last?.id ?? null,
      text,
      fileIds,
      entities: attached,
    });
  };
  const footer =
    awaitingSteers.length > 0
      ? awaitingSteers.map((steer) => (
          <View key={steer.key} style={styles.pending}>
            <PersonBubble text={steer.text} muted />
            <Text style={[styles.caption, { color: colors.muted }]}>{t.chat.steerPending}</Text>
          </View>
        ))
      : null;

  const composer = (
    <Composer
      attachments={attachments}
      entities={entities}
      entitiesAllowed
      running={running}
      onSend={sendMessage}
      onStop={() => {
        if (conversationId) stop.mutate(conversationId, { onError: failed(t.chat.sendFailed) });
      }}
      disabled={!canSend || send.isPending || sendSide.isPending}
      editing={editing}
      onEditCancel={() => setEditing(null)}
      onEditSend={(text) => {
        const message = messages.find((candidate) => candidate.id === editing?.messageId);
        setEditing(null);
        if (message) start(editOf(message, text));
      }}
      placeholder={placeholder}
    />
  );

  return (
    <>
      <Thread
        messages={shown}
        conversationKey={conversationId ?? 'new'}
        focusedId={editing?.messageId ?? focused}
        intro={intro}
        footer={footer}
        composer={composer}
        renderMessage={(message, index) => {
          const latest = index === shown.length - 1;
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
                reaction={reactions.get(message.id)}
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
  pending: { alignItems: 'flex-end', gap: 4 },
  caption: { fontSize: 12 },
  // A message opened from the search, marked a moment.
  focused: { borderRadius: 14, margin: -8, padding: 8 },
});
