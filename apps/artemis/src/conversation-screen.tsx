import type { ArtemisUIMessage, TurnInput } from '@ismou-workspace/artemis-contracts';
import {
  activityOf,
  cardKeyOf,
  isRunning,
  linkedFilesOf,
  sourcesOf,
  threadItemsOf,
  useArtemisPreferences,
  useAttachableTypes,
  useCapabilities,
  useCards,
  useConversation,
  useConversations,
  useMainConversation,
  useSelectBranch,
  useSendTurn,
  useSteers,
  useStopTurn,
  useTurn,
} from '@ismou-workspace/artemis-contracts/client';
import {
  AppPage,
  Artemis,
  ArtemisName,
  type ArtemisState,
  Button,
  colors,
  IconButton,
  Notice,
  PageState,
  Skeleton,
  Text,
  tint,
  useToast,
} from '@ismou-workspace/mobile-ui';
import { router, useLocalSearchParams } from 'expo-router';
import { ArrowLeftIcon, ChatsIcon } from 'phosphor-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AccountButton } from './account-button';
import type { AnswerContext } from './answers/answer-body';
import { type ComposedMessage, Composer } from './composer/composer';
import { draftKey } from './composer/drafts';
import { ConversationsSheet } from './conversations/conversations-sheet';
import { NameMenu } from './conversations/name-menu';
import { titleOf } from './conversations/title';
import { suggestionsOf } from './suggestions';
import { EditSheet, MessageSheet, type Pressed } from './thread/message-sheet';
import { StepsSheet } from './thread/steps-sheet';
import { Thread } from './thread/thread';
import { useMessageFocus } from './thread/use-message-focus';
import { useClientMessages, useMessages } from './translations';
import { editedTurn, messageTurn, sentMessage, withAnswer } from './turns';
import { useOffline } from './use-offline';

/** Goes to a conversation: none for the main one, `new` for a side one not started. */
function go(conversation: string | undefined, message?: string) {
  router.setParams({ conversation, message, text: undefined });
}

/** Artemis's one screen: a conversation, the main one unless a side one is open. */
export function ConversationScreen() {
  const params = useLocalSearchParams<{ conversation?: string; message?: string; text?: string }>();
  const t = useMessages();
  const client = useClientMessages();
  const toast = useToast();

  const onMain = params.conversation === undefined;
  const main = useMainConversation({ around: onMain ? params.message : undefined });
  const mainId = main.conversation?.id;
  const isMain = onMain || params.conversation === mainId;
  const sideId = isMain || params.conversation === 'new' ? undefined : params.conversation;
  const side = useConversation(sideId, { around: isMain ? undefined : params.message });
  const pages = isMain ? main : side;
  const id = isMain ? mainId : sideId;
  const list = useConversations();
  const summary = list.data?.find((conversation) => conversation.id === id);

  const gone = sideId !== undefined && side.isError && list.data !== undefined && !summary;
  useEffect(() => {
    if (!gone) return;
    toast({ message: t.page.gone });
    go(undefined);
  }, [gone, t, toast]);

  // The words a link brought are in the field: they come only once.
  useEffect(() => {
    if (params.text !== undefined) router.setParams({ text: undefined });
  }, [params.text]);

  // Another conversation answered: said once.
  const unread = useMemo(
    () => list.data?.filter((conversation) => conversation.unread && conversation.id !== id) ?? [],
    [list.data, id],
  );
  const said = useRef<Set<string>>(null);
  useEffect(() => {
    if (!list.data) return;
    const seen = said.current;
    said.current = new Set(unread.map((conversation) => conversation.id));
    const news = seen && unread.find((conversation) => !seen.has(conversation.id));
    if (!news) return;
    toast({
      message: t.page.newAnswer(
        news.isMain ? t.conversations.main : titleOf(news, t.page.newConversation),
      ),
      action: { label: t.page.open, run: () => go(news.isMain ? undefined : news.id) },
    });
  }, [list.data, unread, t, toast]);

  const held = pages.messages;
  const { running, answer } = useTurn(id, isRunning(held.at(-1)));
  const [sent, setSent] = useState<{ message: ArtemisUIMessage; before: Set<string> }>();
  const arrived =
    sent &&
    held.some(
      (message) =>
        message.role === 'user' &&
        !sent.before.has(message.id) &&
        message.metadata?.parentId === sent.message.metadata?.parentId,
    );
  useEffect(() => {
    if (arrived) setSent(undefined);
  }, [arrived]);
  useEffect(() => setSent(undefined), [params.conversation === 'new' ? 'new' : id]);

  const written = withAnswer(sent && !arrived ? [...held, sent.message] : held, answer);
  const send = useSendTurn(id, (started) => go(started));
  const stop = useStopTurn();
  const selectBranch = useSelectBranch();
  const steers = useSteers(id, running, answer?.parts ?? []);
  const busy = running || send.isPending;

  const capabilities = useCapabilities().data;
  const offline = useOffline();
  const asleep = capabilities?.asleep ?? null;
  const showProgress = useArtemisPreferences().data?.showProgress ?? false;
  const loading = isMain ? main.isPending : sideId !== undefined && side.isPending;
  const failed = pages.isError && !pages.conversation && !gone && params.conversation !== 'new';
  const blocked = offline || asleep !== null || loading || failed || send.isPending;

  const cards = useCards(
    written.flatMap((message) =>
      message.parts.flatMap((part) => (part.type === 'data-card' ? [part.data] : [])),
    ),
  );
  const cardsByKey = new Map(cards.map((card) => [cardKeyOf(card.ref, card.occurrence), card]));

  const failure = useCallback(() => toast({ message: t.conversations.failed }), [toast, t]);
  const start = (input: TurnInput) => send.mutate(input, { onError: failure });

  const onSend = async (content: ComposedMessage): Promise<boolean> => {
    try {
      if (running) {
        await steers.send(content);
        return true;
      }
      const parentId = written.at(-1)?.id ?? null;
      setSent({
        message: sentMessage(parentId, content.text),
        before: new Set(held.map((message) => message.id)),
      });
      await send.mutateAsync(messageTurn(parentId, content));
      return true;
    } catch {
      setSent(undefined);
      return false;
    }
  };

  const onChoose = (choice: string) => void onSend({ text: choice, fileIds: [], entities: [] });
  const last = written.at(-1);
  const contextOf = (messageId: string): AnswerContext => {
    const parts = written.find((message) => message.id === messageId)?.parts ?? [];
    return {
      sources: sourcesOf(parts),
      files: linkedFilesOf(parts),
      cards: cardsByKey,
      onChoose: messageId === last?.id && !busy && !blocked ? onChoose : undefined,
    };
  };

  const lastPerson = written.findLast((message) => message.role === 'user');
  const seenId = !running && last?.role === 'assistant' ? lastPerson?.id : undefined;
  const focused = useMessageFocus(pages.conversation, running, params.message);

  const types = useAttachableTypes().data ?? [];
  const today = new Date().toDateString();
  const quiet =
    !busy &&
    !blocked &&
    isMain &&
    !written.some(
      (message) =>
        message.role === 'user' &&
        new Date(message.metadata?.createdAt ?? 0).toDateString() === today,
    );
  const suggestions = quiet ? (
    <View style={styles.suggestions}>
      {suggestionsOf(
        types.map((type) => type.shape),
        capabilities?.webSearch ?? false,
      ).map((shape) => (
        <Button
          key={shape}
          label={t.suggestions[shape]}
          variant="mist"
          onPress={() => onChoose(t.suggestions[shape])}
        />
      ))}
    </View>
  ) : undefined;

  const activity = offline
    ? client.activity.offline
    : asleep
      ? client.activity.offline
      : busy
        ? showProgress
          ? activityOf(answer, client.activity)
          : client.activity.thinking
        : undefined;
  const state: ArtemisState = offline || asleep ? 'asleep' : busy ? 'thinks' : 'waits';

  // Everything deleted here: the empty main conversation says so.
  const [cleared, setCleared] = useState(false);
  const [conversations, setConversations] = useState(false);
  const [menu, setMenu] = useState(false);
  const [pressed, setPressed] = useState<Pressed | null>(null);
  const [editing, setEditing] = useState<ArtemisUIMessage | null>(null);
  const [steps, setSteps] = useState<ArtemisUIMessage | null>(null);
  const draft = draftKey(isMain ? undefined : (sideId ?? 'new'));
  // A side conversation deleted or everything deleted: back to the main one.
  const onDeleted = (deleted: string) => {
    if (deleted === sideId) go(undefined);
  };

  const content = () => {
    if (loading) return <Skeleton rows={4} />;
    if (failed) {
      return (
        <PageState
          title={t.page.loadFailed}
          text={t.page.loadFailedText}
          action={{ label: t.page.retry, onPress: pages.refetch }}
        />
      );
    }
    if (written.length === 0) {
      // Everything deleted: the main one greets as a line of the page.
      return (
        <View style={styles.empty}>
          {isMain ? (
            cleared && <Text style={styles.centred}>{t.page.fresh}</Text>
          ) : (
            <>
              <Text style={styles.title}>{t.page.emptyTitle}</Text>
              <Text variant="small" style={styles.centred}>
                {t.page.emptyText}
              </Text>
            </>
          )}
          {suggestions}
        </View>
      );
    }
    return (
      <Thread
        key={id}
        entries={threadItemsOf(written)}
        messages={written}
        conversationId={id ?? ''}
        contextOf={contextOf}
        focusedId={focused}
        busy={busy}
        seenId={seenId}
        footer={suggestions}
        loadingBefore={pages.hasBefore}
        onLoadBefore={() => void pages.loadBefore()}
        onLoadAfter={() => void pages.loadAfter()}
        onPressed={setPressed}
        onRetry={(message) => start({ kind: 'retry', messageId: message.id })}
        onSelectVersion={(messageId) => {
          if (id) selectBranch.mutate({ conversationId: id, messageId }, { onError: failure });
        }}
      />
    );
  };

  return (
    <AppPage
      plain
      head={
        <View style={styles.head}>
          {isMain ? (
            <View>
              <IconButton
                icon={ChatsIcon}
                label={unread.length > 0 ? t.page.newAnswerDot : t.page.conversations}
                onPress={() => setConversations(true)}
              />
              {unread.length > 0 ? <View style={styles.dot} /> : null}
            </View>
          ) : (
            <IconButton icon={ArrowLeftIcon} label={t.page.back} onPress={() => go(undefined)} />
          )}
          <View style={styles.her}>
            <Artemis state={state} size={60} />
            <ArtemisName doing={activity} onPress={() => setMenu(true)} />
          </View>
          <AccountButton />
        </View>
      }
      bar={
        <View>
          {asleep ? <Notice text={t.page.asleep[asleep]} /> : null}
          <Composer
            key={draft}
            draft={draft}
            prefill={params.text}
            running={running}
            blocked={blocked}
            asleep={asleep !== null}
            onSend={onSend}
            onStop={() => {
              if (id) stop.mutate(id, { onError: failure });
            }}
          />
        </View>
      }
    >
      {content()}
      <ConversationsSheet
        visible={conversations}
        onClose={() => setConversations(false)}
        onOpen={(conversationId, messageId) => {
          setConversations(false);
          go(conversationId, messageId);
        }}
        onNew={() => {
          setConversations(false);
          go('new');
        }}
        onDeleted={onDeleted}
      />
      <NameMenu
        visible={menu}
        onClose={() => setMenu(false)}
        conversation={summary}
        main={isMain}
        others={list.data?.filter((conversation) => !conversation.isMain).length ?? 0}
        onConversations={() => setConversations(true)}
        onDeleted={() => go(undefined)}
        onCleared={() => setCleared(true)}
      />
      <MessageSheet
        pressed={pressed}
        busy={busy || blocked}
        onClose={() => setPressed(null)}
        onEdit={setEditing}
        onRetry={(message) => start({ kind: 'retry', messageId: message.id })}
        onSteps={setSteps}
      />
      {editing ? (
        <EditSheet
          message={editing}
          followed={written.at(-1)?.id !== editing.id}
          onClose={() => setEditing(null)}
          onSend={(text) => start(editedTurn(editing, text))}
        />
      ) : null}
      <StepsSheet message={steps} onClose={() => setSteps(null)} />
    </AppPage>
  );
}

const styles = StyleSheet.create({
  head: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
  },
  her: { alignItems: 'center' },
  dot: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: tint('pink').base,
  },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 28 },
  title: { fontSize: 22, fontWeight: '600', textAlign: 'center' },
  centred: { textAlign: 'center', color: colors.ink },
  suggestions: { alignItems: 'center', gap: 8, paddingTop: 16 },
});
