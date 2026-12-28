import {
  type DecryptedItem,
  type ItemContentInput,
  ItemContentSchema,
} from '@ismou-workspace/pass-contracts/items';

export function item(
  id: string,
  content: ItemContentInput,
  rest: Partial<Omit<DecryptedItem, 'id' | 'content'>> = {},
): DecryptedItem {
  return {
    id,
    vaultId: 'personal',
    revision: 1,
    trashedAt: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...rest,
    content: ItemContentSchema.parse(content),
  };
}
