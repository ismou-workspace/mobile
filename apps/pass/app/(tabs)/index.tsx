import {
  Banner,
  ChoiceSheet,
  EmptyState,
  Fab,
  FilterChip,
  HorizontalRow,
  Loading,
  SearchBar,
  SectionHeader,
  useColors,
} from '@ismou-workspace/mobile-ui';
import { useRouter } from 'expo-router';
import {
  CreditCardIcon,
  IdentificationCardIcon,
  LockKeyIcon,
  NoteIcon,
  SquaresFourIcon,
  TrashIcon,
} from 'phosphor-react-native';
import { useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { KeyboardAvoidingView, useKeyboardState } from 'react-native-keyboard-controller';
import type { ItemKind } from '../../src/domain/items';
import {
  countsOf,
  filterIndex,
  type IndexedItem,
  indexForSearch,
  type ListFilter,
} from '../../src/domain/list';
import { iconHostOf } from '../../src/domain/sites';
import { BiometricOffer } from '../../src/screens/biometric-offer';
import { ItemRow } from '../../src/screens/item-row';
import { OnboardingCard } from '../../src/screens/onboarding';
import { useMessages } from '../../src/translations';
import { type VaultItem, vault } from '../../src/vault/bridge';
import { useSiteIcons } from '../../src/vault/use-site-icons';
import { useVaultItems } from '../../src/vault/use-vault';
import { useVault } from '../../src/vault/vault-gate';

const FILTERS: readonly ListFilter[] = ['all', 'login', 'card', 'identity', 'note', 'trash'];

const KIND_ICONS = {
  all: SquaresFourIcon,
  login: LockKeyIcon,
  card: CreditCardIcon,
  identity: IdentificationCardIcon,
  note: NoteIcon,
  trash: TrashIcon,
} as const;

const NEW_KINDS: readonly ItemKind[] = ['login', 'card', 'identity', 'note'];

/** A line of the list: a section's label, or an item. */
type Line = { key: string; label: string } | { key: string; entry: IndexedItem<VaultItem> };

/** The vault's items: searched, filtered by kind, the trash apart, favourites first. */
export default function ItemsScreen() {
  const colors = useColors();
  const t = useMessages();
  const router = useRouter();
  const { status, browsable, requestUnlock } = useVault();
  const unlocked = status?.state === 'unlocked';
  const keyboardVisible = useKeyboardState((state) => state.isVisible);
  const { items: full } = useVaultItems(unlocked);
  // Locked with the suggestion index on: the items it keeps, read-only; opening one asks for the unlock.
  const [indexed, setIndexed] = useState<VaultItem[] | null>(null);
  useEffect(() => {
    if (!browsable) return setIndexed(null);
    vault
      .indexedItems()
      .then(setIndexed)
      .catch(() => setIndexed([]));
  }, [browsable]);
  const items = unlocked ? full : browsable ? indexed : null;
  const [query, setQuery] = useState('');
  // The field answers at once; the list follows when the phone has time, so typing never waits for 500 rows.
  const deferredQuery = useDeferredValue(query);
  const [filter, setFilter] = useState<ListFilter>('all');
  const [choosingKind, setChoosingKind] = useState(false);

  const counts = useMemo(() => countsOf(items ?? []), [items]);
  const index = useMemo(() => indexForSearch(items ?? []), [items]);
  const visible = useMemo(
    () => filterIndex(index, filter, deferredQuery),
    [index, filter, deferredQuery],
  );
  const hostOf = useMemo(() => {
    const hosts = new Map<string, string>();
    for (const { item } of index) {
      const urls = Array.isArray(item.content.urls)
        ? item.content.urls.filter((url): url is string => typeof url === 'string')
        : [];
      const host = iconHostOf(urls);
      if (host) hosts.set(item.id, host);
    }
    return hosts;
  }, [index]);
  const icons = useSiteIcons(useMemo(() => [...hostOf.values()], [hostOf]));

  const grouped = filter === 'all' && deferredQuery.trim() === '';
  const lines = useMemo<Line[]>(() => {
    if (!grouped) return visible.map((entry) => ({ key: entry.item.id, entry }));
    const favourites = visible.filter((entry) => entry.favorite);
    const others = visible.filter((entry) => !entry.favorite);
    return [
      ...(favourites.length > 0 ? [{ key: 'favourites', label: t.items.favourites }] : []),
      ...favourites.map((entry) => ({ key: entry.item.id, entry })),
      ...(others.length > 0 ? [{ key: 'everything', label: t.items.everything }] : []),
      ...others.map((entry) => ({ key: entry.item.id, entry })),
    ];
  }, [grouped, visible, t]);

  const open = useCallback(
    (id: string) => {
      if (unlocked) router.push({ pathname: '/item/[id]', params: { id } });
      else requestUnlock(id);
    },
    [router, unlocked, requestUnlock],
  );

  const empty =
    filter === 'trash'
      ? { title: t.items.trashEmptyTitle, description: t.items.trashEmptyDescription }
      : deferredQuery.trim() !== ''
        ? { title: t.items.noMatch }
        : { title: t.items.emptyTitle, description: t.items.emptyDescription };

  return (
    <KeyboardAvoidingView
      behavior="padding"
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <View style={styles.header}>
        <SearchBar
          value={query}
          onChangeText={setQuery}
          placeholder={t.items.search}
          clearLabel={t.items.clearSearch}
        />
        <HorizontalRow gap={8}>
          {FILTERS.map((name) => (
            <FilterChip
              key={name}
              label={t.kinds[name]}
              icon={KIND_ICONS[name]}
              count={counts[name]}
              selected={filter === name}
              onPress={() => setFilter(name)}
            />
          ))}
        </HorizontalRow>
      </View>

      {items === null ? (
        <Loading label={t.items.title} />
      ) : (
        <FlatList
          data={lines}
          keyExtractor={(line) => line.key}
          renderItem={({ item: line }) =>
            'label' in line ? (
              <SectionHeader label={line.label} />
            ) : (
              <ItemRow
                id={line.entry.item.id}
                title={line.entry.title || t.item.untitled}
                subtitle={line.entry.subtitle}
                iconUri={icons[hostOf.get(line.entry.item.id) ?? '']}
                onPress={open}
              />
            )
          }
          ListHeaderComponent={
            <View style={styles.top}>
              <OnboardingCard unlocked={unlocked} />
              {!unlocked ? <Banner message={t.items.indexedNote} /> : null}
            </View>
          }
          ListEmptyComponent={<EmptyState title={empty.title} description={empty.description} />}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          initialNumToRender={12}
          maxToRenderPerBatch={12}
          windowSize={7}
          removeClippedSubviews
        />
      )}

      {unlocked && filter !== 'trash' && !keyboardVisible ? (
        <Fab label={t.items.new} onPress={() => setChoosingKind(true)} />
      ) : null}

      <BiometricOffer unlocked={unlocked} />

      <ChoiceSheet
        visible={choosingKind}
        title={t.items.newTitle}
        options={NEW_KINDS.map((kind) => ({
          label: t.kindOne[kind],
          onPress: () => {
            setChoosingKind(false);
            router.push({ pathname: '/item/form', params: { kind } });
          },
        }))}
        onClose={() => setChoosingKind(false)}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8, gap: 12 },
  // Room under the last row for the floating button.
  list: { paddingHorizontal: 16, paddingBottom: 96, gap: 12 },
  top: { gap: 12 },
});
