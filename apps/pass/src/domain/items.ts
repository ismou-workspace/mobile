/*
 * The items of the vault, as the app reads and edits them (the shapes of `pass/contracts`, the
 * vault's items). A write spreads the item's own content and changes only what the form changed:
 * a key this client doesn't know (a newer client's) is kept as it was.
 */

export type ItemKind = 'login' | 'card' | 'identity' | 'note';

export const ITEM_KINDS: readonly ItemKind[] = ['login', 'card', 'identity', 'note'];

export type Raw = Record<string, unknown>;

export type CustomFieldKind = 'text' | 'hidden' | 'totp';

export const CUSTOM_FIELD_KINDS: readonly CustomFieldKind[] = ['text', 'hidden', 'totp'];

/** A field the person added: its own keys are kept whole, so an unknown key survives an edit. */
export interface CustomField extends Raw {
  id: string;
  kind: CustomFieldKind;
  label: string;
  value: string;
}

interface BaseDraft {
  title: string;
  note: string;
  favorite: boolean;
  fields: CustomField[];
}

export interface LoginDraft extends BaseDraft {
  type: 'login';
  username: string;
  email: string;
  password: string;
  totp: string;
  urls: string[];
}

export interface CardDraft extends BaseDraft {
  type: 'card';
  holder: string;
  number: string;
  expiryMonth: string;
  expiryYear: string;
  code: string;
  pin: string;
}

export interface IdentityDraft extends BaseDraft {
  type: 'identity';
  firstName: string;
  middleName: string;
  lastName: string;
  email: string;
  phone: string;
  company: string;
  address1: string;
  address2: string;
  city: string;
  postalCode: string;
  state: string;
  country: string;
}

export interface NoteDraft extends BaseDraft {
  type: 'note';
}

/** What a form edits: an item's content with its defaults applied. */
export type Draft = LoginDraft | CardDraft | IdentityDraft | NoteDraft;

const text = (value: unknown): string => (typeof value === 'string' ? value : '');

/** The items of an array that the reader accepts; anything else is dropped. */
function listOf<T>(value: unknown, read: (entry: unknown) => T | undefined): T[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    const parsed = read(entry);
    return parsed === undefined ? [] : [parsed];
  });
}

const isRecord = (value: unknown): value is Raw =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** A custom field, its keys kept whole. A field without an id is dropped (it can't be edited). */
export function readCustomField(entry: unknown): CustomField | undefined {
  if (!isRecord(entry) || typeof entry.id !== 'string' || entry.id === '') return undefined;
  const kind = CUSTOM_FIELD_KINDS.includes(entry.kind as CustomFieldKind)
    ? (entry.kind as CustomFieldKind)
    : 'text';
  return { ...entry, id: entry.id, kind, label: text(entry.label), value: text(entry.value) };
}

/** A new custom field with this id: a text, nothing written yet. */
export function newCustomField(id: string): CustomField {
  return { id, kind: 'text', label: '', value: '' };
}

/** The form's state for an item of a type, from its content (defaults where it has none). */
export function draftOf(type: ItemKind, raw: Raw): Draft {
  const base: BaseDraft = {
    title: text(raw.title),
    note: text(raw.note),
    favorite: raw.favorite === true,
    fields: listOf(raw.fields, readCustomField),
  };
  switch (type) {
    case 'login':
      return {
        ...base,
        type,
        username: text(raw.username),
        email: text(raw.email),
        password: text(raw.password),
        totp: text(raw.totp),
        urls: listOf(raw.urls, (entry) => (typeof entry === 'string' ? entry : undefined)),
      };
    case 'card':
      return {
        ...base,
        type,
        holder: text(raw.holder),
        number: text(raw.number),
        expiryMonth: text(raw.expiryMonth),
        expiryYear: text(raw.expiryYear),
        code: text(raw.code),
        pin: text(raw.pin),
      };
    case 'identity':
      return {
        ...base,
        type,
        firstName: text(raw.firstName),
        middleName: text(raw.middleName),
        lastName: text(raw.lastName),
        email: text(raw.email),
        phone: text(raw.phone),
        company: text(raw.company),
        address1: text(raw.address1),
        address2: text(raw.address2),
        city: text(raw.city),
        postalCode: text(raw.postalCode),
        state: text(raw.state),
        country: text(raw.country),
      };
    case 'note':
      return { ...base, type };
  }
}

/** A new item's draft: every field empty. */
export function emptyDraft(type: ItemKind): Draft {
  return draftOf(type, {});
}

/**
 * A draft as it is saved: values trimmed, blank websites and blank custom fields dropped (a field
 * with neither a label nor a value). An `androidapp://` address is kept as it is.
 */
export function cleanDraft(draft: Draft): Draft {
  const fields = draft.fields
    .map((field) => ({ ...field, label: field.label.trim(), value: field.value.trim() }))
    .filter((field) => field.label !== '' || field.value !== '');
  const base = { ...draft, title: draft.title.trim(), note: draft.note.trim(), fields };
  switch (base.type) {
    case 'login':
      return {
        ...base,
        username: base.username.trim(),
        email: base.email.trim(),
        totp: base.totp.trim(),
        urls: base.urls.map((url) => url.trim()).filter((url) => url !== ''),
      };
    case 'card':
      return {
        ...base,
        holder: base.holder.trim(),
        number: base.number.replace(/\s/g, ''),
        expiryMonth: base.expiryMonth.trim(),
        expiryYear: base.expiryYear.trim(),
      };
    case 'identity':
      return base;
    case 'note':
      return base;
  }
}

/**
 * The content to write: the item's own keys, with what the form changed over them. Keys the form
 * doesn't edit (a login's passkeys and password history, the last use) are kept as they were.
 */
export function patchContent(raw: Raw, draft: Draft): Raw {
  return { ...raw, ...draft };
}

/** The passkeys a login holds, summarised for matching and for the picker. */
export interface PasskeySummary {
  rpId: string;
  rpName: string;
  userName: string;
}

export function passkeysOf(raw: Raw): PasskeySummary[] {
  return listOf(raw.passkeys, (entry) => {
    if (!isRecord(entry) || typeof entry.rpId !== 'string' || entry.rpId === '') return undefined;
    return { rpId: entry.rpId, rpName: text(entry.rpName), userName: text(entry.userName) };
  });
}

export function lastUsedOf(raw: Raw): string {
  return text(raw.lastUsedAt);
}

/** A card's last four digits, for showing it (`•••• 4242`). */
export function cardEnding(number: string): string {
  const digits = number.replace(/\D/g, '');
  return digits.length >= 4 ? digits.slice(-4) : digits;
}

/** The line under an item's title: who it signs in as, which card, whose identity. */
export function subtitleOf(type: ItemKind, raw: Raw): string {
  const draft = draftOf(type, raw);
  switch (draft.type) {
    case 'login':
      return draft.username || draft.email;
    case 'card':
      return draft.number ? `•••• ${cardEnding(draft.number)}` : draft.holder;
    case 'identity':
      return (
        [draft.firstName, draft.middleName, draft.lastName]
          .map((part) => part.trim())
          .filter(Boolean)
          .join(' ') || draft.email
      );
    case 'note':
      return draft.note.split('\n', 1)[0]?.slice(0, 120) ?? '';
  }
}

/** Lowercase, without accents: what a search compares. */
export function normalizeSearch(value: string): string {
  const decomposed = typeof value.normalize === 'function' ? value.normalize('NFD') : value;
  return decomposed.replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

/** The text a search looks in: the title first, then what helps find the item. */
export function searchTextOf(type: ItemKind, raw: Raw): string {
  const draft = draftOf(type, raw);
  const parts: string[] = [draft.title, subtitleOf(type, raw)];
  if (draft.type === 'login') parts.push(draft.email, draft.username, ...draft.urls);
  if (draft.type === 'identity') parts.push(draft.email, draft.company);
  if (draft.type === 'card') parts.push(draft.holder);
  parts.push(...draft.fields.filter((field) => field.kind === 'text').map((field) => field.label));
  parts.push(draft.note.slice(0, 2_000));
  return normalizeSearch(parts.join(' '));
}
