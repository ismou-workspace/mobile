import {
  compareItems,
  type DecryptedItem,
  type ItemType,
  matchesSearch,
} from '@ismou-workspace/pass-contracts/items';

/** The trash keeps an item this long before the server deletes it (`TRASH_TTL_MS` of the contracts). */
const TRASH_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface ListChoice {
  type?: ItemType;
  vaultId?: string;
  query?: string;
}

export interface ItemGroups {
  favorites: DecryptedItem[];
  others: DecryptedItem[];
}

/** The items out of the trash that the choice keeps: favourites apart, each group by last use, then title. */
export function listedItems(
  items: readonly DecryptedItem[],
  { type, vaultId, query = '' }: ListChoice = {},
): ItemGroups {
  const kept = items
    .filter(
      (item) =>
        !item.trashedAt &&
        (!type || item.content.type === type) &&
        (!vaultId || item.vaultId === vaultId) &&
        matchesSearch(item.content, query),
    )
    .sort(compareItems);
  return {
    favorites: kept.filter((item) => item.content.favorite),
    others: kept.filter((item) => !item.content.favorite),
  };
}

/** The trash, the latest deletion first. */
export function trashedItems(items: readonly DecryptedItem[]): DecryptedItem[] {
  return items
    .filter((item) => item.trashedAt)
    .sort((a, b) => (b.trashedAt ?? '').localeCompare(a.trashedAt ?? ''));
}

/** Days before the trash deletes an item for good, at least one. */
export function daysLeft(trashedAt: string, now = new Date()): number {
  const elapsed = now.getTime() - new Date(trashedAt).getTime();
  return Math.max(1, Math.ceil(TRASH_DAYS - elapsed / DAY_MS));
}

/** An item whose vault is gone shows in the first one. */
export function vaultIdOf(item: DecryptedItem, vaults: readonly { id: string }[]): string {
  return vaults.some((vault) => vault.id === item.vaultId) ? item.vaultId : (vaults[0]?.id ?? '');
}
