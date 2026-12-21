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
import { memo, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AssistantMessage } from '@/answers/assistant-message';
import { useMessages } from '@/translations';
import { type ComposedMessage, Composer, type Editing, editTint } from './composer';
import { MessageSheet } from './message-sheet';
import { MessageVersions } from './message-versions';
import { type PendingSteer, steerTextsOf, unarrivedSteers } from './pending-steers';
import { PersonBubble, PersonMessage, REACTION_ROOM } from './person-message';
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

/** A failed request's message: its title, and the server's words under it when there are some. */
function failureOf(title: string) {
  return (error: unknown) =>
    notify(error instanceof Error && error.message ? `${title}: ${error.message}` : title);
}

/** The answer being written, in place of its message once kept, or after the kept ones until then. */
function withAnswer(
  kept: readonly ArtemisUIMessage[],
  answer: ArtemisUIMessage | undefined,
): ArtemisUIMessage[] {
  if (!answer) return [...kept];
  return kept.some((message) => message.id === answer.id)
    ? kept.map((message) => (message.id === answer.id ? answer : message))
    : [...kept, answer];
}

/** The answer not begun yet, to a message: no parts, running, so it shows as a typing bubble. */
function pendingReplyTo(parentId: string | null): ArtemisUIMessage {
  const id = `pending-${parentId ?? 'start'}`;
  return {
    id,
    role: 'assistant',
    parts: [],
    metadata: { parentId, versionIds: [id], createdAt: '', status: 'running' },
  };
}

/** The reaction each person's message got: the emoji its answer reacts with (`react`). */
function reactionsOf(messages: readonly ArtemisUIMessage[]): ReadonlyMap<string, string> {
  const reactions = new Map<string, string>();
  for (const message of messages) {
    const answered = message.metadata?.parentId;
    if (message.role !== 'assistant' || !answered) continue;
    const emoji = reactionOf(message.parts);
    if (emoji) reactions.set(answered, emoji);
  }
  return reactions;
}

/**
 * A message's key on screen. An answer is keyed by the message it answers, so its typing bubble and
 * its written text are the same row: the bubble becomes the text in place. A message sent from this
 * screen keeps the key it was shown with (`adopted`: the server's id to that key) once the server
 * holds it: the row never remounts.
 */
function keyOf(message: ArtemisUIMessage, adopted: ReadonlyMap<string, string>): string {
  if (message.role === 'user') return adopted.get(message.id) ?? message.id;
  const answered = message.metadata?.parentId;
  return `reply-${(answered ? adopted.get(answered) : undefined) ?? answered ?? message.id}`;
}

/** A message just sent, shown at once, before the server holds it. */
interface SentMessage {
  key: string;
  parentId: string | null;
  message: ArtemisUIMessage;
  /** The person's messages the conversation held when it was sent: none of them is it. */
  before: ReadonlySet<string>;
}

function sentMessageOf(
  parentId: string | null,
  text: string,
  before: ReadonlySet<string>,
): SentMessage {
  const key = `sent-${crypto.randomUUID()}`;
  return {
    key,
    parentId,
    before,
    message: {
      id: key,
      role: 'user',
      parts: text === '' ? [] : [{ type: 'text', text }],
      metadata: { parentId, versionIds: [key], createdAt: new Date().toISOString() },
    },
  };
}

interface RowProps {
  message: ArtemisUIMessage;
  focused: boolean;
  busy: boolean;
  onOpen: (message: ArtemisUIMessage) => void;
  onSelectVersion: (messageId: string) => void;
}

interface PersonRowProps extends RowProps {
  edited: boolean;
  reaction: string | undefined;
  /** Under the last message, once the assistant has taken it in. */
  seen: boolean;
}

/**
 * A person's row. Memoised: a row whose message and props did not change is not drawn again while
 * the answer is written.
 */
const PersonRow = memo(function PersonRow({
  message,
  focused,
  busy,
  edited,
  reaction,
  seen,
  onOpen,
  onSelectVersion,
}: PersonRowProps) {
  const colors = useColors();
  const t = useMessages().chat;
  const openSheet = useCallback(() => onOpen(message), [onOpen, message]);
  return (
    <View
      style={[
        styles.message,
        focused && [styles.focused, { backgroundColor: editTint(colors.accent) }],
      ]}
    >
      <PersonMessage
        message={message}
        edited={edited}
        reaction={reaction}
        onLongPress={openSheet}
      />
      <MessageVersions message={message} align="end" disabled={busy} onSelect={onSelectVersion} />
      {seen ? (
        <Text
          style={[
            styles.seen,
            // A reacted message of more than 5 characters: its reaction sits at the start, so "Seen"
            // moves up into the room reserved for it, and they don't meet.
            reaction !== undefined && textOf(message.parts).length > 5 ? styles.seenUp : undefined,
            { color: colors.muted },
          ]}
        >
          {t.seen}
        </Text>
      ) : null}
    </View>
  );
});

interface AssistantRowProps extends RowProps {
  conversationId: string;
  latest: boolean;
}

/** An answer's row, memoised as the person's is. */
const AssistantRow = memo(function AssistantRow({
  conversationId,
  message,
  latest,
  focused,
  busy,
  onOpen,
  onSelectVersion,
}: AssistantRowProps) {
  const colors = useColors();
  // Stable while the answer is written (its message changes at each chunk): the bubbles it is given
  // are not drawn again for it.
  const latestMessage = useRef(message);
  latestMessage.current = message;
  const openSheet = useCallback(() => onOpen(latestMessage.current), [onOpen]);
  return (
    <View
      style={[
        styles.message,
        focused && [styles.focused, { backgroundColor: editTint(colors.accent) }],
      ]}
    >
      <AssistantMessage
        conversationId={conversationId}
        message={message}
        latest={latest}
        onLongPress={openSheet}
      />
      {isRunning(message) ? null : (
        <MessageVersions
          message={message}
          align="start"
          disabled={busy}
          onSelect={onSelectVersion}
        />
      )}
    </View>
  );
});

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
  /** The room above the first message: what a bar floating over the top takes (the home's). */
  topRoom?: number;
  /**
   * In the panel: the main chat is writing its answer, so a question is not a steer into this
   * conversation but a new side chat of its own, started by the question and shown in the panel.
   */
  mainRunning?: boolean;
}

/**
 * A conversation and its composer: the version shown, the answer being written as it is written,
 * the message just sent shown at once (with its typing bubble until the answer comes), and what can
 * be done with each message (a long press: copy, edit, write again, other versions).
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
  topRoom,
}: ConversationChatProps) {
  const t = useMessages();
  const held = conversation?.messages ?? [];

  // A message sent from this screen shows at once; once the server holds it, it stands in its
  // place, under the key it had: no remount, no entrance replayed.
  const [sent, setSent] = useState<SentMessage>();
  const adopted = useRef(new Map<string, string>());
  const arrived = sent
    ? held.find(
        (message) =>
          message.role === 'user' &&
          !sent.before.has(message.id) &&
          (message.metadata?.parentId ?? null) === sent.parentId,
      )
    : undefined;
  if (sent && arrived) adopted.current.set(arrived.id, sent.key);
  useEffect(() => {
    if (arrived) setSent(undefined);
  }, [arrived]);
  const kept = sent && !arrived ? [...held, sent.message] : held;

  // The answer being written shows as it is written, in its place.
  const { running, answer } = useTurn(conversationId, isRunning(held.at(-1)));
  const written = useMemo(() => withAnswer(kept, answer), [kept, answer]);
  const attachments = useAttachments();
  const entities = useEntityAttachments();
  const send = useSendTurn(conversationId, onStarted);
  // A question asked while the main chat writes its answer starts a side chat (no id until sent).
  const sendSide = useSendTurn(undefined, onStarted);
  const stop = useStopTurn();
  const selectBranch = useSelectBranch();
  // From the moment a message is sent, not from the server's reply: the typing bubble comes with it.
  const busy = running || send.isPending || sendSide.isPending;
  const awaiting = busy && written.at(-1)?.role !== 'assistant';
  const awaitedParent = written.at(-1)?.id ?? null;
  // A stable object per message answered: the typing bubble is not drawn again as the turn goes on.
  const pending = useMemo(() => pendingReplyTo(awaitedParent), [awaitedParent]);
  const reactions = useMemo(() => reactionsOf(written), [written]);
  const shown = useMemo(() => {
    const list = awaiting ? [...written, pending] : written;
    // An answer that is only a reaction leaves no message: the reaction shows on the person's.
    return list.filter(
      (message) =>
        !(
          message.role === 'assistant' &&
          message.metadata?.status === 'complete' &&
          reactionOf(message.parts) &&
          textOf(message.parts) === '' &&
          filesOf(message.parts).size === 0
        ),
    );
  }, [awaiting, written, pending]);
  const last = shown.at(-1);
  const lastPerson = shown.findLast((message) => message.role === 'user')?.id;
  // The assistant has taken the message in once it runs (or answered): "Seen", under the last one.
  const seen = (running && !send.isPending) || last?.role === 'assistant';
  const focused = useMessageFocus(conversation, running, messageId);
  const colors = useColors();

  const [editing, setEditing] = useState<Editing | null>(null);
  // The message whose options are open; kept while its sheet slides away.
  const [sheetFor, setSheetFor] = useState<ArtemisUIMessage | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const failed = failureOf;
  const start = (input: TurnInput) => send.mutate(input, { onError: failed(t.chat.sendFailed) });
  const sendFailedTitle = t.chat.sendFailed;
  const showVersion = useCallback(
    (messageId: string) => {
      if (conversationId) {
        selectBranch.mutate({ conversationId, messageId }, { onError: failureOf(sendFailedTitle) });
      }
    },
    [conversationId, selectBranch.mutate, sendFailedTitle],
  );
  const openSheet = useCallback((message: ArtemisUIMessage) => {
    setSheetFor(message);
    setSheetOpen(true);
  }, []);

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
          setPendingSteers((list) => list.filter((pendingSteer) => pendingSteer.key !== steer.key));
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
    // The message answered is the branch's last one, a reaction-only answer included.
    const parentId = written.at(-1)?.id ?? null;
    setSent(
      sentMessageOf(
        parentId,
        text,
        new Set(held.filter((message) => message.role === 'user').map((message) => message.id)),
      ),
    );
    send.mutate(
      { kind: 'message', parentId, text, fileIds, entities: attached },
      {
        onError: (error) => {
          setSent(undefined);
          failed(t.chat.sendFailed)(error);
        },
      },
    );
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
        const message = written.find((candidate) => candidate.id === editing?.messageId);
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
        keyOf={(message) => keyOf(message, adopted.current)}
        topRoom={topRoom}
        conversationKey={conversationId ?? 'new'}
        focusedId={editing?.messageId ?? focused}
        intro={intro}
        footer={footer}
        composer={composer}
        renderMessage={(message, index) => {
          const isFocused = message.id === focused;
          return message.role === 'user' ? (
            <PersonRow
              message={message}
              focused={isFocused}
              busy={busy}
              edited={editing?.messageId === message.id}
              reaction={reactions.get(message.id)}
              seen={seen && message.id === lastPerson}
              onOpen={openSheet}
              onSelectVersion={showVersion}
            />
          ) : (
            <AssistantRow
              conversationId={conversationId ?? ''}
              message={message}
              latest={index === shown.length - 1}
              focused={isFocused}
              busy={busy}
              onOpen={openSheet}
              onSelectVersion={showVersion}
            />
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
  seen: { fontSize: 12, alignSelf: 'flex-end' },
  seenUp: { marginTop: -REACTION_ROOM },
  // A message opened from the search, marked a moment.
  focused: { borderRadius: 14, margin: -8, padding: 8 },
});
