import {
  Button,
  ChoiceSheet,
  EmptyState,
  FilterChip,
  HorizontalRow,
  LetterMark,
  ListRow,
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
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { draftOf, type ItemKind, subtitleOf } from '../../src/domain/items';
import { countsOf, type ListableItem, type ListFilter, visibleItems } from '../../src/domain/list';
import { useMessages } from '../../src/translations';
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

/** The vault's items: searched, filtered by kind, the trash apart, favourites first. */
export default function ItemsScreen() {
  const colors = useColors();
  const t = useMessages();
  const router = useRouter();
  const { status } = useVault();
  const { items } = useVaultItems(status?.state === 'unlocked');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<ListFilter>('all');
  const [choosingKind, setChoosingKind] = useState(false);

  const counts = useMemo(() => countsOf(items ?? []), [items]);
  const visible = useMemo(() => visibleItems(items ?? [], filter, query), [items, filter, query]);
  const grouped = filter === 'all' && query.trim() === '';
  const favourites = grouped ? visible.filter((item) => isFavourite(item)) : [];
  const others = grouped ? visible.filter((item) => !isFavourite(item)) : visible;

  const open = (id: string) => router.push({ pathname: '/item/[id]', params: { id } });

  const row = (item: (typeof visible)[number]) => {
    const draft = draftOf(item.kind, item.content);
    const title = draft.title || t.item.untitled;
    return (
      <ListRow
        key={item.id}
        title={title}
        description={subtitleOf(item.kind, item.content)}
        leading={<LetterMark title={title} size={40} />}
        chevron
        onPress={() => open(item.id)}
      />
    );
  };

  const empty =
    filter === 'trash'
      ? { title: t.items.trashEmptyTitle, description: t.items.trashEmptyDescription }
      : query.trim() !== ''
        ? { title: t.items.noMatch }
        : { title: t.items.emptyTitle, description: t.items.emptyDescription };

  return (
    <>
      <ScrollView
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={styles.list}
      >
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

        {items === null ? (
          <Loading label={t.items.title} />
        ) : visible.length === 0 ? (
          <EmptyState
            title={empty.title}
            description={empty.description}
            action={
              filter === 'trash' || query.trim() !== ''
                ? undefined
                : { label: t.items.new, onPress: () => setChoosingKind(true) }
            }
          />
        ) : grouped ? (
          <>
            {favourites.length > 0 ? <SectionHeader label={t.items.favourites} /> : null}
            {favourites.map(row)}
            {others.length > 0 ? <SectionHeader label={t.items.everything} /> : null}
            {others.map(row)}
          </>
        ) : (
          visible.map(row)
        )}

        {filter === 'trash' || items === null ? null : (
          <View style={styles.actions}>
            <Button label={t.items.new} onPress={() => setChoosingKind(true)} />
          </View>
        )}
      </ScrollView>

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
    </>
  );
}

function isFavourite(item: ListableItem): boolean {
  return draftOf(item.kind, item.content).favorite;
}

const styles = StyleSheet.create({
  list: { padding: 16, gap: 12 },
  actions: { marginTop: 4 },
});
