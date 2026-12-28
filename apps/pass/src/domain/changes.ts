import type { Item, ItemChange } from '@ismou-workspace/mobile-pass-vault';
import type { DecryptedItem } from '@ismou-workspace/pass-contracts/items';

/** What one action changes in an item; applied to the item as it was, it undoes the action. */
export type ChangedField = 'trashed' | 'vaultId' | 'content';

const formerOf = (item: DecryptedItem, field: ChangedField): Partial<ItemChange> => {
  if (field === 'trashed') return { trashed: item.trashedAt !== null };
  if (field === 'vaultId') return { vaultId: item.vaultId };
  return { content: item.content };
};

/** The change to make to each item, from the revision read. */
export function changesOf(
  items: readonly DecryptedItem[],
  change: (item: DecryptedItem) => Omit<ItemChange, 'id' | 'revision'>,
): ItemChange[] {
  return items.map((item) => ({ id: item.id, revision: item.revision, ...change(item) }));
}

/**
 * The inverse of a change: each item's former value, sent with the revision the change gave it, so that a
 * later change on another device makes it a conflict.
 */
export function inverseOf(
  before: readonly DecryptedItem[],
  saved: readonly Item[],
  field: ChangedField,
): ItemChange[] {
  const former = new Map(before.map((item) => [item.id, item]));
  return saved.flatMap(({ id, revision }) => {
    const item = former.get(id);
    return item ? [{ id, revision, ...formerOf(item, field) }] : [];
  });
}

/** An item is marked used at most once an hour. */
const USED_EVERY_MS = 60 * 60 * 1000;

export function usedChange(item: DecryptedItem, now = new Date()): ItemChange | undefined {
  const last = item.content.lastUsedAt;
  if (item.trashedAt || (last && now.getTime() - Date.parse(last) < USED_EVERY_MS))
    return undefined;
  return {
    id: item.id,
    revision: item.revision,
    content: { ...item.content, lastUsedAt: now.toISOString() },
  };
}
