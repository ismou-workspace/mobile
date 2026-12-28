import type { ItemContent } from '@ismou-workspace/pass-contracts/items';

/** What a row's copy button copies; a note, or an empty field, has none. */
export function quickCopy(
  content: ItemContent,
): { kind: 'password' | 'number' | 'email'; value: string } | undefined {
  const [kind, value] =
    content.type === 'login'
      ? (['password', content.password] as const)
      : content.type === 'card'
        ? (['number', content.number] as const)
        : content.type === 'identity'
          ? (['email', content.email] as const)
          : (['password', ''] as const);
  return value ? { kind, value } : undefined;
}
