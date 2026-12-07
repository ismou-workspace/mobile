import { type DriveItem, searchItems } from '@ismou-workspace/mobile-drive-provider';
import {
  Alert,
  EmptyState,
  IconButton,
  Input,
  MagnifyingGlass,
  Panel,
  RowSkeleton,
  Screen,
  space,
  useEndInset,
  WarningCircle,
  X,
} from '@ismou-workspace/mobile-ui';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { messageOf, useItemActions } from './item-actions';
import { ItemRow } from './item-row';
import { texts } from './texts';

/** Searching the drive by name: the field in the top bar, the results as they come. */
export function SearchView({ onBack }: { onBack: () => void }) {
  const endInset = useEndInset();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<DriveItem[]>();
  const [failure, setFailure] = useState<string>();
  const [searching, setSearching] = useState(false);
  const words = query.trim();

  const search = useCallback(async () => {
    if (!words) {
      setResults(undefined);
      return;
    }
    setSearching(true);
    try {
      setResults(await searchItems(words));
      setFailure(undefined);
    } catch (error) {
      setFailure(messageOf(error));
    } finally {
      setSearching(false);
    }
  }, [words]);

  useEffect(() => {
    const timer = setTimeout(() => void search(), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const { press, showMenu, sheets } = useItemActions(() => void search());

  return (
    <Screen
      onBack={onBack}
      titleContent={
        <Input
          icon={MagnifyingGlass}
          accessibilityLabel={texts.search}
          placeholder={texts.searchPlaceholder}
          autoFocus
          returnKeyType="search"
          value={query}
          onChangeText={setQuery}
          trailing={
            query ? (
              <IconButton
                icon={X}
                label={texts.clear}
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
        <FlatList
          keyboardShouldPersistTaps="handled"
          data={words ? (results ?? []) : []}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[styles.list, { paddingBottom: endInset }]}
          renderItem={({ item }) => (
            <ItemRow item={item} onPress={() => press(item)} onMore={() => showMenu(item)} />
          )}
          ListHeaderComponent={
            failure ? (
              <View style={styles.notes}>
                <Alert tone="danger" icon={WarningCircle} title={failure} />
              </View>
            ) : undefined
          }
          ListEmptyComponent={
            !words ? (
              <EmptyState
                icon={MagnifyingGlass}
                title={texts.search}
                description={texts.searchHint}
              />
            ) : searching && results === undefined ? (
              <View>
                {[0, 1, 2].map((it) => (
                  <RowSkeleton key={it} />
                ))}
              </View>
            ) : results && !failure ? (
              <EmptyState
                icon={MagnifyingGlass}
                title={texts.noResults(words)}
                description={texts.noResultsHint}
              />
            ) : undefined
          }
        />
      </Panel>
      {sheets}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { padding: space.sm, flexGrow: 1 },
  notes: { paddingBottom: space.sm },
});
