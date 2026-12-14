/*
 * The items list: the vault's items filtered by a search and a kind, the trash apart, favourites
 * first, then titles in order. Pure over the vault's item shape.
 */
import { draftOf, type ItemKind, normalizeSearch, type Raw, searchTextOf } from './items';

export type ListFilter = 'all' | ItemKind | 'trash';

export interface ListableItem {
  id: string;
  kind: ItemKind;
  trashed: boolean;
  content: Raw;
}

/** The items the list shows for a filter and a query (every word of it must be found). */
export function visibleItems<Item extends ListableItem>(
  items: readonly Item[],
  filter: ListFilter,
  query: string,
): Item[] {
  const words = normalizeSearch(query).split(/\s+/).filter(Boolean);
  return items
    .filter((item) => {
      if (filter === 'trash') return item.trashed;
      if (item.trashed) return false;
      return filter === 'all' || item.kind === filter;
    })
    .filter((item) => {
      const text = searchTextOf(item.kind, item.content);
      return words.every((word) => text.includes(word));
    })
    .sort((a, b) => {
      const favourite = Number(favoriteOf(b)) - Number(favoriteOf(a));
      if (favourite !== 0) return favourite;
      return titleOf(a).localeCompare(titleOf(b));
    });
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

function favoriteOf(item: ListableItem): boolean {
  return draftOf(item.kind, item.content).favorite;
}

function titleOf(item: ListableItem): string {
  return draftOf(item.kind, item.content).title;
}
