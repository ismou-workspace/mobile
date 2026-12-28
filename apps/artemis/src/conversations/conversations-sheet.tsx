import type { ConversationSummary, SearchKind } from '@ismou-workspace/artemis-contracts';
import { useConversations, useSearch } from '@ismou-workspace/artemis-contracts/client';
import {
  Artemis,
  Button,
  colors,
  Empty,
  Field,
  IconButton,
  Menu,
  Row,
  Sheet,
  Skeleton,
  Text,
  tint,
} from '@ismou-workspace/mobile-ui';
import { useLocale } from '@ismou-workspace/translations/react';
import { DotsThreeIcon, PencilSimpleIcon, TrashIcon } from 'phosphor-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useMessages } from '@/translations';
import { marked } from './marked';
import { RenameDialog } from './rename-dialog';
import { titleOf } from './title';
import { useDelete } from './use-delete';

type Summary = ConversationSummary;

/** The conversations: searched, opened, renamed, deleted. */
export function ConversationsSheet({
  visible,
  onClose,
  onOpen,
  onNew,
  onDeleted,
}: {
  visible: boolean;
  onClose: () => void;
  /** A conversation chosen, at a message when one was found. */
  onOpen: (conversationId: string | undefined, messageId?: string) => void;
  onNew: () => void;
  onDeleted: (conversationId: string) => void;
}) {
  const t = useMessages();
  const c = t.conversations;
  const locale = useLocale();
  const list = useConversations();
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<SearchKind>();
  const searching = query.trim() !== '';
  const search = useSearch(query, kind, visible && searching);
  const [menuFor, setMenuFor] = useState<Summary | null>(null);
  const [renaming, setRenaming] = useState<Summary | null>(null);
  const remove = useDelete(onDeleted);

  const main = list.data?.find((conversation) => conversation.isMain);
  const sides = list.data?.filter((conversation) => !conversation.isMain) ?? [];
  const idOf = (conversationId: string) =>
    conversationId === main?.id ? undefined : conversationId;
  const groups = search.results.data?.groups ?? [];
  const totalOf = (of: SearchKind) => groups.find((group) => group.kind === of)?.total ?? 0;

  const detailOf = (conversation: Summary) => {
    if (conversation.running) return c.answering;
    if (conversation.unread) return c.newAnswer;
    return new Date(conversation.updatedAt).toLocaleDateString(locale, {
      day: 'numeric',
      month: 'short',
    });
  };
  const row = (conversation: Summary) => {
    const { isMain } = conversation;
    return (
      <Row
        key={conversation.id}
        media={isMain ? <Artemis size={44} /> : undefined}
        title={isMain ? c.main : titleOf(conversation, t.page.newConversation)}
        detail={detailOf(conversation)}
        onPress={() => onOpen(idOf(conversation.id))}
        onTrash={isMain ? undefined : () => remove(conversation)}
        trashLabel={c.delete}
        end={
          <View style={styles.end}>
            {conversation.unread ? <View style={styles.dot} /> : null}
            {isMain ? null : (
              <IconButton
                icon={DotsThreeIcon}
                label={c.more}
                onPress={() => setMenuFor(conversation)}
              />
            )}
          </View>
        }
      />
    );
  };

  const excerpt = (text: string) => (
    <Text numberOfLines={3}>
      {marked(text, search.settled).map((part, index) => (
        // The parts of one text never move.
        <Text key={index} style={part.found ? styles.found : undefined}>
          {part.text}
        </Text>
      ))}
    </Text>
  );

  const results = () => {
    if (search.results.isError) {
      return <Empty title={c.searchFailed} text={c.searchFailedText} />;
    }
    if (!search.results.data) return <Skeleton rows={3} />;
    if (groups.every((group) => group.items.length === 0)) {
      return <Empty title={c.noResults(search.settled)} text={c.noResultsText} />;
    }
    return groups.map((group) =>
      group.kind === 'conversations' ? (
        <View key={group.kind}>{group.items.map(row)}</View>
      ) : (
        <View key={group.kind}>
          {group.items.map((result) => (
            <View key={result.id} style={styles.result}>
              <Row
                title={titleOf(result.conversation, c.main)}
                onPress={() => onOpen(idOf(result.conversation.id), result.id)}
              />
              {excerpt(result.excerpt)}
            </View>
          ))}
        </View>
      ),
    );
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={c.title}
      height={0.92}
      head={
        <View style={styles.head}>
          <Field label={c.search} value={query} onChangeText={setQuery} />
          {searching ? (
            <View style={styles.chips}>
              {([undefined, 'conversations', 'messages'] as const).map((of) => {
                const count = of ? totalOf(of) : totalOf('conversations') + totalOf('messages');
                return (
                  <Button
                    key={of ?? 'all'}
                    label={c.chip(of ? c[of] : c.all, count)}
                    size="small"
                    variant={kind === of ? 'ink' : 'mist'}
                    disabled={count === 0 && kind !== of}
                    onPress={() => setKind(of)}
                  />
                );
              })}
            </View>
          ) : null}
        </View>
      }
      foot={
        <View style={styles.foot}>
          <Button label={c.close} size="tall" variant="mist" onPress={onClose} style={styles.one} />
          <Button label={c.newConversation} size="tall" onPress={onNew} style={styles.one} />
        </View>
      }
    >
      {searching ? (
        <>
          {search.loading ? <Text variant="small">{c.searching}</Text> : null}
          {results()}
        </>
      ) : (
        <>
          {list.isPending ? <Skeleton rows={4} /> : null}
          {main ? row(main) : null}
          {sides.map(row)}
          {list.data && sides.length === 0 ? <Text variant="small">{c.none}</Text> : null}
        </>
      )}
      <Menu
        visible={menuFor !== null}
        onClose={() => setMenuFor(null)}
        items={[
          {
            label: c.rename,
            icon: PencilSimpleIcon,
            onPress: () => setRenaming(menuFor),
          },
          {
            label: c.delete,
            icon: TrashIcon,
            danger: true,
            onPress: () => menuFor && remove(menuFor),
          },
        ]}
      />
      {renaming ? <RenameDialog conversation={renaming} onClose={() => setRenaming(null)} /> : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  head: { gap: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  foot: { flexDirection: 'row', gap: 8 },
  one: { flex: 1 },
  end: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: tint('pink').base },
  result: { gap: 2, borderBottomWidth: 1, borderBottomColor: colors.line, paddingBottom: 8 },
  found: { fontWeight: '600' },
});
