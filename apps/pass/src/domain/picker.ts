/*
 * The picker's candidates: the items of the request's kind, the ones that already serve the caller
 * first, then favourites, the latest used, and the titles in order. Pure over the vault's item shape.
 */
import {
  draftOf,
  type ItemKind,
  lastUsedOf,
  normalizeSearch,
  passkeysOf,
  type Raw,
  searchTextOf,
  subtitleOf,
} from './items';
import { type Caller, type CallerMatch, matchCaller } from './linking';

/** What the caller asks for: a passkey is a login's, for the relying party `rpId`. */
export type PickKind = ItemKind | 'passkey';

export type PickPurpose = 'fill' | 'save-login' | 'save-passkey';

export interface PickRequest {
  kind: PickKind;
  purpose: PickPurpose;
  caller: Caller;
  rpId?: string;
}

/** The part of a vault item the picker reads. */
export interface PickableItem {
  id: string;
  kind: ItemKind;
  trashed: boolean;
  content: Raw;
}

export interface Candidate {
  id: string;
  kind: ItemKind;
  title: string;
  subtitle: string;
  favorite: boolean;
  match: CallerMatch;
  /** Whether "always" may link the caller to it (a login the caller isn't linked to yet). */
  canLinkAlways: boolean;
}

const MATCH_RANK: Record<CallerMatch, number> = { linked: 0, related: 1, none: 2 };

/** Whether an item is one the request can take. */
function isCandidate(item: PickableItem, request: PickRequest): boolean {
  if (item.trashed) return false;
  if (request.kind === 'passkey') return item.kind === 'login';
  return item.kind === request.kind;
}

/** How an item serves the request's caller: by its addresses, or, for a passkey, its relying party. */
function matchOf(item: PickableItem, request: PickRequest): CallerMatch {
  if (item.kind !== 'login') return 'none';
  if (request.kind === 'passkey' && request.rpId) {
    const rpId = request.rpId;
    if (passkeysOf(item.content).some((passkey) => passkey.rpId === rpId)) return 'linked';
  }
  const draft = draftOf('login', item.content);
  return draft.type === 'login' ? matchCaller(draft.urls, request.caller) : 'none';
}

/**
 * The candidates of a request, filtered by a query (every word of it must be found in the item) and
 * ranked: the caller's first, then favourites, the latest used, and the titles in alphabetical order.
 */
export function candidatesFor(
  items: readonly PickableItem[],
  request: PickRequest,
  query: string,
): Candidate[] {
  const words = normalizeSearch(query).split(/\s+/).filter(Boolean);
  const ranked = items
    .filter((item) => isCandidate(item, request))
    .filter((item) => {
      const text = searchTextOf(item.kind, item.content);
      return words.every((word) => text.includes(word));
    })
    .map((item) => {
      const draft = draftOf(item.kind, item.content);
      const match = matchOf(item, request);
      const subtitle = subtitleOf(item.kind, item.content);
      return {
        item,
        candidate: {
          id: item.id,
          kind: item.kind,
          title: draft.title || subtitle,
          subtitle,
          favorite: draft.favorite,
          match,
          canLinkAlways: request.purpose === 'fill' && item.kind === 'login' && match !== 'linked',
        },
        lastUsed: lastUsedOf(item.content),
      };
    });
  ranked.sort(
    (a, b) =>
      MATCH_RANK[a.candidate.match] - MATCH_RANK[b.candidate.match] ||
      Number(b.candidate.favorite) - Number(a.candidate.favorite) ||
      compareDesc(a.lastUsed, b.lastUsed) ||
      a.candidate.title.localeCompare(b.candidate.title),
  );
  return ranked.map((entry) => entry.candidate);
}

/** Later dates first; an item never used comes after the used ones. */
function compareDesc(a: string, b: string): number {
  if (a === b) return 0;
  if (!a) return 1;
  if (!b) return -1;
  return a < b ? 1 : -1;
}
