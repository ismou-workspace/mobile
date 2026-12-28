import { describe, expect, it } from 'vitest';
import { decryptedItems } from '../src/domain/items';
import { daysLeft, listedItems, trashedItems, vaultIdOf } from '../src/domain/list';
import { item } from './items';

const bank = item('1', { type: 'login', title: 'Bank', favorite: true });
const card = item('2', { type: 'card', title: 'Visa' }, { updatedAt: '2026-03-01T00:00:00.000Z' });
const mail = item('3', { type: 'login', title: 'Mail' }, { vaultId: 'work' });
const old = item('4', { type: 'note', title: 'Old' }, { trashedAt: '2026-05-01T00:00:00.000Z' });
const items = [mail, old, card, bank];

const ids = (list: { id: string }[]) => list.map(({ id }) => id);

describe('the list', () => {
  it('sets favourites apart, the latest changed first, and leaves the trash out', () => {
    const { favorites, others } = listedItems(items);
    expect(ids(favorites)).toEqual(['1']);
    expect(ids(others)).toEqual(['2', '3']);
  });

  it('narrows by type, vault and search', () => {
    expect(ids(listedItems(items, { type: 'login', vaultId: 'work' }).others)).toEqual(['3']);
    expect(ids(listedItems(items, { query: 'vis' }).others)).toEqual(['2']);
  });

  it('counts the days an item has left in the trash', () => {
    expect(ids(trashedItems(items))).toEqual(['4']);
    expect(daysLeft('2026-05-01T00:00:00.000Z', new Date('2026-05-11T00:00:00.000Z'))).toBe(20);
    expect(daysLeft('2026-05-01T00:00:00.000Z', new Date('2026-07-01T00:00:00.000Z'))).toBe(1);
  });

  it('shows an item of a vanished vault in the first one', () => {
    expect(vaultIdOf(mail, [{ id: 'personal' }])).toBe('personal');
  });

  it('reads the items the module gives, keeping unknown keys', () => {
    const [read] = decryptedItems([
      { ...bank, content: { type: 'login', title: 'Bank', later: 'kept' } },
      { ...bank, content: { title: 'no type' } },
    ]);
    expect(read?.content).toMatchObject({ title: 'Bank', password: '', later: 'kept' });
  });
});
