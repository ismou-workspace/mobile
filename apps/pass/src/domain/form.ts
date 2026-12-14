/*
 * The item form's rules, as pure functions: what stops a save, the content written for a draft over
 * the item's own, and the id of a new custom field. The screen calls them; the tests check them.
 */
import { cleanDraft, type Draft, patchContent, type Raw } from './items';
import { parseTotp } from './totp';

export type DraftProblem = 'name' | 'totp';

/**
 * What stops a save: a blank name, or a one-time code key that cannot be read (a login's, or a custom
 * field of the one-time code kind).
 */
export function draftProblems(draft: Draft): DraftProblem[] {
  const problems: DraftProblem[] = [];
  if (draft.title.trim() === '') problems.push('name');
  const codes = [
    ...(draft.type === 'login' ? [draft.totp] : []),
    ...draft.fields.filter((field) => field.kind === 'totp').map((field) => field.value),
  ];
  if (codes.some((code) => code.trim() !== '' && !parseTotp(code))) problems.push('totp');
  return problems;
}

/**
 * The content written for a draft: the draft's cleaned values over the item's own content (the keys
 * the form doesn't edit, and the keys this client doesn't know, are kept). The vault keeps a login's
 * password history when the password changes. `previous` is `undefined` for a new item.
 */
export function contentFor(previous: Raw | undefined, draft: Draft): Raw {
  return patchContent(previous ?? {}, cleanDraft(draft));
}

/** A new custom field's id: eight hex digits, from the random source the caller gives. */
export function newFieldId(randomInt: (max: number) => number): string {
  let id = '';
  for (let index = 0; index < 8; index += 1) {
    id += randomInt(16).toString(16);
  }
  return id;
}
