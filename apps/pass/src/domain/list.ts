/*
 * The items list: the vault's items filtered by a search and a kind, the trash apart, favourites
 * first, then titles in order. Pure over the vault's item shape. With hundreds of items, the work that
 * does not depend on the query (the search text, the order) is done once, by `indexForSearch`, so a
 * keystroke only filters.
 */
import {
  draftOf,
  type ItemKind,
  normalizeSearch,
  type Raw,
  searchTextOf,
  subtitleOf,
} from './items';

export type ListFilter = 'all' | ItemKind | 'trash';

export interface ListableItem {
  id: string;
  kind: ItemKind;
  trashed: boolean;
  content: Raw;
}

/** An item with what a search needs of it, in the list's order. */
export interface IndexedItem<Item extends ListableItem> {
  item: Item;
  /** The normalized text a search looks in. */
  text: string;
  favorite: boolean;
  /** What a row writes, read once: the title (empty when untitled) and the line under it. */
  title: string;
  subtitle: string;
}

/** The items in the list's order (favourites first, then titles), each with its search text. Once per set of items. */
export function indexForSearch<Item extends ListableItem>(
  items: readonly Item[],
): IndexedItem<Item>[] {
  return items
    .map((item) => {
      const draft = draftOf(item.kind, item.content);
      return {
        entry: {
          item,
          text: searchTextOf(item.kind, item.content),
          favorite: draft.favorite,
          title: draft.title,
          subtitle: subtitleOf(item.kind, item.content),
        },
        title: draft.title,
      };
    })
    .sort((a, b) => {
      const favourite = Number(b.entry.favorite) - Number(a.entry.favorite);
      return favourite !== 0 ? favourite : a.title.localeCompare(b.title);
    })
    .map(({ entry }) => entry);
}

/** The entries an index shows for a filter and a query (every word of it must be found), in its order. */
export function filterIndex<Item extends ListableItem>(
  index: readonly IndexedItem<Item>[],
  filter: ListFilter,
  query: string,
): IndexedItem<Item>[] {
  const words = normalizeSearch(query).split(/\s+/).filter(Boolean);
  const out: IndexedItem<Item>[] = [];
  for (const entry of index) {
    const { item, text } = entry;
    if (filter === 'trash') {
      if (!item.trashed) continue;
    } else {
      if (item.trashed) continue;
      if (filter !== 'all' && item.kind !== filter) continue;
    }
    if (words.every((word) => text.includes(word))) out.push(entry);
  }
  return out;
}

/** The items an index shows for a filter and a query, in its order. */
export function visibleFromIndex<Item extends ListableItem>(
  index: readonly IndexedItem<Item>[],
  filter: ListFilter,
  query: string,
): Item[] {
  return filterIndex(index, filter, query).map((entry) => entry.item);
}

/** The items the list shows for a filter and a query (every word of it must be found). */
export function visibleItems<Item extends ListableItem>(
  items: readonly Item[],
  filter: ListFilter,
  query: string,
): Item[] {
  return visibleFromIndex(indexForSearch(items), filter, query);
}

/** How many items each filter holds, for the chips (the trash counts its own). */
export function countsOf(items: readonly ListableItem[]): Record<ListFilter, number> {
  const counts: Record<ListFilter, number> = {
    all: 0,
    login: 0,
    card: 0,
    identity: 0,
    note: 0,
    trash: 0,
  };
  for (const item of items) {
    if (item.trashed) {
      counts.trash += 1;
      continue;
    }
    counts.all += 1;
    counts[item.kind] += 1;
  }
  return counts;
}
