import { describe, expect, it } from 'vitest';
import {
  countsOf,
  filterIndex,
  indexForSearch,
  type ListableItem,
  visibleFromIndex,
  visibleItems,
} from '../src/domain/list';

const items: ListableItem[] = [
  { id: '1', kind: 'login', trashed: false, content: { title: 'Zebra', favorite: false } },
  { id: '2', kind: 'login', trashed: false, content: { title: 'Apple', favorite: false } },
  { id: '3', kind: 'card', trashed: false, content: { title: 'Visa', number: '4111111111111111' } },
  { id: '4', kind: 'login', trashed: true, content: { title: 'Old' } },
  {
    id: '5',
    kind: 'note',
    trashed: false,
    content: { title: 'Mango', favorite: true, note: 'idea' },
  },
];

describe('visibleItems', () => {
  it('puts favourites first, then titles in order', () => {
    // Mango is the favourite; then Apple, Visa, Zebra in alphabetical order.
    expect(visibleItems(items, 'all', '').map((item) => item.id)).toEqual(['5', '2', '3', '1']);
  });

  it('shows the trash apart, and only the trash, under its filter', () => {
    expect(visibleItems(items, 'trash', '').map((item) => item.id)).toEqual(['4']);
  });

  it('filters by kind', () => {
    expect(visibleItems(items, 'login', '').map((item) => item.id)).toEqual(['2', '1']);
  });

  it('searches every word of the query, accents aside', () => {
    expect(visibleItems(items, 'all', 'ZEBRA').map((item) => item.id)).toEqual(['1']);
    expect(visibleItems(items, 'all', 'idea mango').map((item) => item.id)).toEqual(['5']);
    expect(visibleItems(items, 'all', 'idea apple')).toEqual([]);
  });

  it('counts each filter, the trash apart from the rest', () => {
    expect(countsOf(items)).toEqual({ all: 4, login: 2, card: 1, identity: 0, note: 1, trash: 1 });
  });
});

describe('index', () => {
  const mk = (id: string, title: string, favorite = false, trashed = false) =>
    ({
      id,
      kind: 'login' as const,
      trashed,
      content: { title, favorite, username: `${title}@x.fr` },
    }) as never;

  it('orders favourites first, filters by every word, keeps the trash apart', async () => {
    const { indexForSearch, filterIndex } = await import('../src/domain/list');
    const index = indexForSearch([
      mk('b', 'Bravo'),
      mk('a', 'Alpha'),
      mk('f', 'Zulu', true),
      mk('t', 'Old', false, true),
    ]);
    expect(filterIndex(index, 'all', '').map((e) => e.item.id)).toEqual(['f', 'a', 'b']);
    expect(filterIndex(index, 'all', 'bra x').map((e) => e.item.id)).toEqual(['b']);
    expect(filterIndex(index, 'trash', '').map((e) => e.item.id)).toEqual(['t']);
  });
});

describe('the search index', () => {
  it('is built once in the list’s order and filtered without rebuilding it', () => {
    const index = indexForSearch(items);
    expect(index.map((entry) => entry.title)).toEqual(['Mango', 'Apple', 'Old', 'Visa', 'Zebra']);
    expect(filterIndex(index, 'all', 'a').map((entry) => entry.item.id)).toEqual([
      '5',
      '2',
      '3',
      '1',
    ]);
    expect(visibleFromIndex(index, 'trash', 'old').map((item) => item.id)).toEqual(['4']);
  });

  it('lists an untitled item, ahead of the titled ones but behind favourites', () => {
    const untitled: ListableItem = {
      id: '6',
      kind: 'note',
      trashed: false,
      content: { note: 'x' },
    };
    const ids = visibleItems([untitled, ...items], 'all', '').map((item) => item.id);
    expect(ids).toEqual(['5', '6', '2', '3', '1']);
  });
});
