import { describe, expect, it } from 'vitest';
import { autoLockMinutesOf, isAutoLockDue, millisUntilAutoLock } from '../src/domain/auto-lock';
import {
  cardEnding,
  cleanDraft,
  draftOf,
  emptyDraft,
  normalizeSearch,
  passkeysOf,
  patchContent,
  type Raw,
  readCustomField,
  searchTextOf,
  subtitleOf,
} from '../src/domain/items';
import type { Caller } from '../src/domain/linking';
import { candidatesFor, type PickableItem, type PickRequest } from '../src/domain/picker';
import { patchSettings, settingsOf } from '../src/domain/settings';

describe('patching an item keeps the keys this client does not know', () => {
  it('keeps a newer key at the top level and inside a custom field', () => {
    const stored: Raw = {
      type: 'login',
      title: 'Shop',
      username: 'me',
      password: 'old',
      futureKey: { nested: [1, 2] },
      fields: [{ id: 'f1', kind: 'hidden', label: 'PIN', value: '1234', extra: true }],
      passkeys: [{ rpId: 'example.com', credentialId: 'abc', privateKey: 'k' }],
      lastUsedAt: '2026-12-01T10:00:00.000Z',
    };
    const draft = draftOf('login', stored);
    if (draft.type !== 'login') throw new Error('not a login');
    const edited = { ...draft, password: 'new', fields: draft.fields };
    const next = patchContent(stored, edited);

    expect(next.password).toBe('new');
    expect(next.username).toBe('me');
    expect(next.futureKey).toEqual({ nested: [1, 2] });
    expect(next.passkeys).toEqual(stored.passkeys);
    expect(next.lastUsedAt).toBe('2026-12-01T10:00:00.000Z');
    expect(next.fields).toEqual([
      { id: 'f1', kind: 'hidden', label: 'PIN', value: '1234', extra: true },
    ]);
  });

  it('reads defaults for what an older item lacks', () => {
    const draft = draftOf('login', { type: 'login' });
    expect(draft).toMatchObject({ title: '', username: '', urls: [], favorite: false, fields: [] });
    expect(emptyDraft('card')).toMatchObject({ type: 'card', number: '', pin: '' });
  });

  it('drops a custom field without an id and gives the others a kind', () => {
    expect(readCustomField({ label: 'no id' })).toBeUndefined();
    expect(readCustomField({ id: 'a', kind: 'weird' })).toEqual({
      id: 'a',
      kind: 'text',
      label: '',
      value: '',
    });
  });
});

describe('item texts', () => {
  it('shows a card by its last four digits and a login by its username', () => {
    expect(cardEnding('4242 4242 4242 4242')).toBe('4242');
    expect(subtitleOf('card', { number: '4242424242424242', holder: 'A' })).toBe('•••• 4242');
    expect(subtitleOf('login', { username: 'me@example.com', email: 'other' })).toBe(
      'me@example.com',
    );
    expect(subtitleOf('note', { note: 'first line\nsecond' })).toBe('first line');
  });

  it('searches accents as plain letters', () => {
    expect(normalizeSearch('Électricité')).toBe('electricite');
    expect(searchTextOf('login', { title: 'Banque', urls: ['https://banque.fr'] })).toContain(
      'banque.fr',
    );
  });

  it('reads the passkeys of a login', () => {
    expect(passkeysOf({ passkeys: [{ rpId: 'a.com', rpName: 'A' }, { rpName: 'no rp' }] })).toEqual(
      [{ rpId: 'a.com', rpName: 'A', userName: '' }],
    );
  });
});

const item = (
  id: string,
  kind: PickableItem['kind'],
  content: Raw,
  trashed = false,
): PickableItem => ({
  id,
  kind,
  trashed,
  content,
});

const fill = (caller: Caller, patch: Partial<PickRequest> = {}): PickRequest => ({
  kind: 'login',
  purpose: 'fill',
  caller,
  ...patch,
});

describe('picker candidates', () => {
  const shop: Caller = { packageName: 'com.example.shop' };
  const items: PickableItem[] = [
    item('plain', 'login', { title: 'Zeta', username: 'z', urls: ['https://zeta.org'] }),
    item('appy', 'login', { title: 'Shop app', urls: ['androidapp://com.example.shop'] }),
    item('fav', 'login', { title: 'Mail', favorite: true, urls: ['https://mail.org'] }),
    item('recent', 'login', { title: 'Alpha', lastUsedAt: '2026-12-10T00:00:00.000Z' }),
    item('old', 'login', { title: 'Beta', lastUsedAt: '2026-01-01T00:00:00.000Z' }),
    item('trash', 'login', { title: 'Gone' }, true),
    item('card', 'card', { title: 'Visa', number: '4242424242424242' }),
  ];

  it('lists the items of the kind asked, never the trashed ones', () => {
    const ids = candidatesFor(items, fill(shop), '').map((candidate) => candidate.id);
    expect(ids).not.toContain('trash');
    expect(ids).not.toContain('card');
    expect(ids).toHaveLength(5);
  });

  it('puts the ones already serving the caller first, then favourites, then recent', () => {
    const ids = candidatesFor(items, fill(shop), '').map((candidate) => candidate.id);
    expect(ids.slice(0, 1)).toEqual(['appy']);
    expect(ids.indexOf('fav')).toBeLessThan(ids.indexOf('recent'));
    expect(ids.indexOf('recent')).toBeLessThan(ids.indexOf('old'));
  });

  it('offers "always" only for a login not yet linked to the caller', () => {
    const byId = new Map(candidatesFor(items, fill(shop), '').map((c) => [c.id, c]));
    expect(byId.get('appy')?.canLinkAlways).toBe(false);
    expect(byId.get('plain')?.canLinkAlways).toBe(true);
    const saving = candidatesFor(items, fill(shop, { purpose: 'save-login' }), '');
    expect(saving.every((candidate) => !candidate.canLinkAlways)).toBe(true);
  });

  it('filters by every word of the query', () => {
    const found = candidatesFor(items, fill(shop), 'shop APP');
    expect(found.map((candidate) => candidate.id)).toEqual(['appy']);
    expect(candidatesFor(items, fill(shop), 'nothing here')).toEqual([]);
  });

  it('lists the cards for a card request', () => {
    const cards = candidatesFor(items, { kind: 'card', purpose: 'fill', caller: shop }, '');
    expect(cards).toEqual([
      expect.objectContaining({ id: 'card', subtitle: '•••• 4242', canLinkAlways: false }),
    ]);
  });

  it('ranks a passkey request by its relying party', () => {
    const withKey = item('key', 'login', {
      title: 'Bank',
      urls: [],
      passkeys: [{ rpId: 'bank.example', rpName: 'Bank', userName: 'me' }],
    });
    const found = candidatesFor(
      [...items, withKey],
      {
        kind: 'passkey',
        purpose: 'fill',
        caller: { web: 'https://bank.example' },
        rpId: 'bank.example',
      },
      '',
    );
    expect(found[0]?.id).toBe('key');
    expect(found[0]?.match).toBe('linked');
  });
});

describe('auto-lock timing', () => {
  it('accepts the choices of the setting and falls back to the default', () => {
    expect(autoLockMinutesOf(240)).toBe(240);
    expect(autoLockMinutesOf(7)).toBe(15);
    expect(autoLockMinutesOf(undefined)).toBe(15);
  });

  it('counts down the idle time, and is due once it reaches the limit', () => {
    expect(millisUntilAutoLock(60_000, 5)).toBe(4 * 60_000);
    expect(millisUntilAutoLock(10 * 60_000, 5)).toBe(0);
    expect(isAutoLockDue(5 * 60_000, 5)).toBe(true);
    expect(isAutoLockDue(5 * 60_000 - 1, 5)).toBe(false);
    expect(isAutoLockDue(null, 5)).toBe(false);
  });
});

describe('vault settings', () => {
  it('read the defaults and keep what they do not know', () => {
    const raw: Raw = {
      autoLockMinutes: 30,
      generator: { length: 99, symbols: false, extra: 1 },
      other: 'kept',
    };
    const settings = settingsOf(raw);
    expect(settings.autoLockMinutes).toBe(30);
    expect(settings.generator.length).toBe(99);
    expect(settings.generator.symbols).toBe(false);
    expect(settings.generator.uppercase).toBe(true);
    const saved = patchSettings(raw, { ...settings, autoLockMinutes: 60 });
    expect(saved).toMatchObject({ autoLockMinutes: 60, other: 'kept' });
    expect(saved.generator).toMatchObject({ extra: 1, symbols: false });
  });
});

describe('a draft as it is saved', () => {
  it('trims values, drops blank websites and blank fields, keeps app addresses', () => {
    const draft = draftOf('login', {
      title: '  Shop  ',
      urls: ['  https://shop.example ', '   ', 'androidapp://com.example.shop'],
      fields: [
        { id: 'a', kind: 'text', label: ' ', value: '' },
        { id: 'b', kind: 'hidden', label: 'PIN ', value: ' 1234 ' },
      ],
    });
    const cleaned = cleanDraft(draft);
    expect(cleaned).toMatchObject({
      title: 'Shop',
      urls: ['https://shop.example', 'androidapp://com.example.shop'],
      fields: [{ id: 'b', label: 'PIN', value: '1234' }],
    });
  });

  it('removes the spaces of a card number', () => {
    const cleaned = cleanDraft(draftOf('card', { number: '4242 4242 4242 4242' }));
    expect(cleaned.type === 'card' && cleaned.number).toBe('4242424242424242');
  });
});
