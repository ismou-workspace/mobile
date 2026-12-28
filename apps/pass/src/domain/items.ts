import type { Item } from '@ismou-workspace/mobile-pass-vault';
import { type DecryptedItem, ItemContentSchema } from '@ismou-workspace/pass-contracts/items';

/**
 * The vault's items as the contracts read them, every default applied; keys this client doesn't know are
 * kept. One whose content isn't an item is left out.
 */
export function decryptedItems(items: readonly Item[]): DecryptedItem[] {
  return items.flatMap((item) => {
    const content = ItemContentSchema.safeParse(item.content);
    return content.success ? [{ ...item, content: content.data }] : [];
  });
}
