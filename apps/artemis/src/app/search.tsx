import type { ConversationSummary, MessageResult } from '@ismou-workspace/artemis-contracts';
import {
  Alert,
  ChatCircle,
  EmptyState,
  formatRelative,
  IconButton,
  Input,
  MagnifyingGlass,
  Panel,
  Row,
  RowSkeleton,
  Screen,
  SectionLabel,
  space,
  useEndInset,
  useTheme,
  WarningCircle,
  X,
} from '@ismou-workspace/mobile-ui';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { SectionList, StyleSheet, View } from 'react-native';
import { search } from '../api/artemis';
import { keys } from '../api/queries';
import { titleOf } from '../features/conversations/conversation-menu';
import { texts } from '../texts';

const t = texts.search;

type Result =
  | { kind: 'conversation'; conversation: ConversationSummary }
  | { kind: 'message'; message: MessageResult };

/** Searching Artemis: conversations by their title, messages by their words; with no words, the recent conversations. */
export default function Search() {
  const router = useRouter();
  const endInset = useEndInset();
  const { ink } = useTheme();
  const [query, setQuery] = useState('');
  const [words, setWords] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setWords(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);

  const results = useQuery({
    queryKey: keys.search(words),
    queryFn: () => search({ q: words }),
    placeholderData: (previous) => previous,
  });

  const sections = (results.data?.groups ?? []).flatMap((group) => {
    if (group.items.length === 0) return [];
    if (group.kind === 'conversations') {
      return [
        {
          title: words ? t.conversations : t.recent,
          data: group.items.map((conversation): Result => ({ kind: 'conversation', conversation })),
        },
      ];
    }
    return [
      {
        title: t.messages,
        data: group.items.map((message): Result => ({ kind: 'message', message })),
      },
    ];
  });

  return (
    <Screen
      onBack={() => router.back()}
      titleContent={
        <Input
          icon={MagnifyingGlass}
          accessibilityLabel={texts.phone.search}
          placeholder={t.placeholder}
          autoFocus
          returnKeyType="search"
          value={query}
          onChangeText={setQuery}
          trailing={
            query ? (
              <IconButton
                icon={X}
                label={texts.phone.screens.clear}
                size="sm"
                tone="muted"
                onPress={() => setQuery('')}
              />
            ) : null
          }
        />
      }
    >
      <Panel>
        <SectionList<Result>
          keyboardShouldPersistTaps="handled"
          sections={sections}
          keyExtractor={(item) =>
            item.kind === 'conversation' ? `c-${item.conversation.id}` : `m-${item.message.id}`
          }
          stickySectionHeadersEnabled={false}
          contentContainerStyle={[styles.list, { paddingBottom: endInset }]}
          renderSectionHeader={({ section }) => (
            <View style={styles.header}>
              <SectionLabel>{section.title}</SectionLabel>
            </View>
          )}
          renderItem={({ item }) =>
            item.kind === 'conversation' ? (
              <Row
                media={<ChatCircle size={24} color={ink.mutedForeground} />}
                title={titleOf(item.conversation)}
                description={formatRelative(Date.parse(item.conversation.updatedAt))}
                onPress={() => router.navigate(`/c/${item.conversation.id}`)}
              />
            ) : (
              <Row
                media={<MagnifyingGlass size={24} color={ink.mutedForeground} />}
                title={titleOf(item.message.conversation)}
                description={item.message.excerpt}
                onPress={() =>
                  router.navigate({
                    pathname: '/c/[id]',
                    params: { id: item.message.conversation.id, focus: item.message.id },
                  })
                }
              />
            )
          }
          ListHeaderComponent={
            results.error ? (
              <Alert tone="danger" icon={WarningCircle} title={results.error.message} />
            ) : undefined
          }
          ListEmptyComponent={
            results.isPending ? (
              <View>
                {[0, 1, 2].map((it) => (
                  <RowSkeleton key={it} />
                ))}
              </View>
            ) : results.data ? (
              <EmptyState
                icon={MagnifyingGlass}
                title={words ? texts.phone.screens.noResults(words) : t.recent}
                description={words ? undefined : texts.layout.noConversations}
              />
            ) : undefined
          }
        />
      </Panel>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { padding: space.sm, flexGrow: 1 },
  header: { paddingTop: space.sm },
});
