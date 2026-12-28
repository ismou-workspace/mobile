import {
  compareItems,
  type DecryptedItem,
  type ItemType,
  matchesSearch,
} from '@ismou-workspace/pass-contracts/items';
import { type Caller, servesCaller } from './caller';

/** What the caller asks for: a passkey is a login's, for the relying party `rpId`. */
export type PickKind = ItemType | 'passkey';

export type PickPurpose = 'fill' | 'save-login' | 'save-passkey';

export interface PickRequest {
  kind: PickKind;
  purpose: PickPurpose;
  caller: Caller;
  rpId?: string;
}

/** The candidates of a request: those linked to the caller, then the others. */
export interface Candidates {
  linked: DecryptedItem[];
  others: DecryptedItem[];
}

function hasPasskeyFor(item: DecryptedItem, rpId: string | undefined): boolean {
  return (
    item.content.type === 'login' && item.content.passkeys.some((passkey) => passkey.rpId === rpId)
  );
}

/** Whether the item serves the caller: by its passkey, or by its addresses. */
export function isLinked(item: DecryptedItem, request: PickRequest): boolean {
  if (request.kind === 'passkey') return hasPasskeyFor(item, request.rpId);
  return item.content.type === 'login' && servesCaller(item.content.urls, request.caller);
}

/**
 * The items a request can take, matching the search. A passkey is only asked of the logins holding one
 * for the relying party.
 */
export function candidatesFor(
  items: readonly DecryptedItem[],
  request: PickRequest,
  query = '',
): Candidates {
  const kind = request.kind === 'passkey' ? 'login' : request.kind;
  const kept = items
    .filter(
      (item) =>
        !item.trashedAt &&
        item.content.type === kind &&
        (request.kind !== 'passkey' || hasPasskeyFor(item, request.rpId)) &&
        matchesSearch(item.content, query),
    )
    .sort(compareItems);
  return {
    linked: kept.filter((item) => isLinked(item, request)),
    others: kept.filter((item) => !isLinked(item, request)),
  };
}
