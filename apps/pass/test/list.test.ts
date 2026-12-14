import { describe, expect, it } from 'vitest';
import { countsOf, type ListableItem, visibleItems } from '../src/domain/list';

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
