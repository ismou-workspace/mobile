import { describe, expect, it } from 'vitest';
import { changesOf, inverseOf, usedChange } from '../src/domain/changes';
import { item } from './items';

const bank = item('1', { type: 'login', title: 'Bank' }, { revision: 3 });
const saved = [{ ...bank, revision: 4 }];

describe('changes', () => {
  it('sends each item’s revision', () => {
    expect(changesOf([bank], () => ({ trashed: true }))).toEqual([
      { id: '1', revision: 3, trashed: true },
    ]);
  });

  it('undoes with the former value, at the revision the change gave', () => {
    expect(inverseOf([bank], saved, 'trashed')).toEqual([{ id: '1', revision: 4, trashed: false }]);
    expect(inverseOf([bank], saved, 'vaultId')).toEqual([
      { id: '1', revision: 4, vaultId: 'personal' },
    ]);
    expect(inverseOf([bank], saved, 'content')[0]?.content).toBe(bank.content);
  });

  it('marks an item used at most once an hour, never in the trash', () => {
    const now = new Date('2026-05-01T12:00:00.000Z');
    const used = item('2', { type: 'note', lastUsedAt: '2026-05-01T11:30:00.000Z' });
    expect(usedChange(used, now)).toBeUndefined();
    expect(usedChange(bank, now)?.content).toMatchObject({ lastUsedAt: now.toISOString() });
    expect(usedChange({ ...bank, trashedAt: now.toISOString() }, now)).toBeUndefined();
  });
});
