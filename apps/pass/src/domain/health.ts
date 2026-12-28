import {
  breachedLogins,
  type DecryptedItem,
  type Digest,
  type HealthCheck,
  passwordFingerprint,
  passwordStrength,
  reusedGroups,
  type SettingsContent,
  type StrengthScore,
  WEAK_PASSWORD_SCORE,
} from '@ismou-workspace/pass-contracts/items';

/** A breach check of the items, as the settings keep it: the account's, for every device. */
export async function checkBreaches(
  items: readonly DecryptedItem[],
  digest: Digest,
  fetchRange?: (prefix: string) => Promise<string>,
  now = new Date(),
): Promise<HealthCheck> {
  const found = await breachedLogins(items, digest, fetchRange);
  const breached = await Promise.all(
    found.slice(0, 1_000).map(async ({ item, count }) => ({
      itemId: item.id,
      count,
      fingerprint: await passwordFingerprint(
        item.content.type === 'login' ? item.content.password : '',
        item.id,
        digest,
      ),
    })),
  );
  return { checkedAt: now.toISOString(), breached };
}

export type ItemAlert =
  | { kind: 'breached'; count: number }
  | { kind: 'reused'; others: DecryptedItem[] }
  | { kind: 'weak'; score: StrengthScore };

/** The worst thing wrong with one login's password: found in a breach, then used twice, then weak. */
export async function itemAlert(
  item: DecryptedItem,
  items: readonly DecryptedItem[],
  settings: SettingsContent,
  digest: Digest,
): Promise<ItemAlert | null> {
  const content = item.content;
  if (item.trashedAt || content.type !== 'login' || !content.password) return null;
  const checked = settings.health?.breached.find((entry) => entry.itemId === item.id);
  if (
    checked &&
    checked.fingerprint === (await passwordFingerprint(content.password, item.id, digest))
  ) {
    return { kind: 'breached', count: checked.count };
  }
  const group = reusedGroups(items).find((entries) => entries.some(({ id }) => id === item.id));
  if (group) return { kind: 'reused', others: group.filter(({ id }) => id !== item.id) };
  const { score } = await passwordStrength(content.password, [
    content.username,
    content.email,
    content.title,
  ]);
  return score < WEAK_PASSWORD_SCORE ? { kind: 'weak', score } : null;
}
