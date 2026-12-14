import { describe, expect, it } from 'vitest';
import { contentFor, draftProblems, newFieldId } from '../src/domain/form';
import { draftOf, emptyDraft, type LoginDraft, type Raw } from '../src/domain/items';

/** An item as a newer client wrote it: keys this client doesn't edit, and keys it doesn't know. */
const newerLogin: Raw = {
  type: 'login',
  title: 'Mail',
  username: 'ada',
  email: '',
  password: 'first-password',
  totp: '',
  urls: ['https://mail.example.com'],
  passkeys: [{ credentialId: 'abc', rpId: 'example.com', privateKey: 'key' }],
  passwordHistory: [{ password: 'older', changedAt: '2026-01-01T00:00:00.000Z' }],
  favorite: false,
  note: '',
  lastUsedAt: '2026-12-01T08:00:00.000Z',
  fields: [{ id: 'f1', kind: 'text', label: 'Pin', value: '1', colour: 'blue' }],
  shadow: { kept: true },
};

describe('the form saves an item over its own content', () => {
  it('changes what the form edited and keeps every other key, unknown ones included', () => {
    const draft = { ...draftOf('login', newerLogin), title: '  Work mail  ' };
    const content = contentFor(newerLogin, draft);
    expect(content.title).toBe('Work mail');
    expect(content.passkeys).toEqual(newerLogin.passkeys);
    expect(content.lastUsedAt).toBe(newerLogin.lastUsedAt);
    expect(content.shadow).toEqual({ kept: true });
    expect((content.fields as Raw[])[0]).toMatchObject({ id: 'f1', colour: 'blue' });
  });

  it('leaves the password history to the vault: the form keeps it as it was', () => {
    const draft = { ...draftOf('login', newerLogin), password: 'second-password' };
    const content = contentFor(newerLogin, draft);
    expect(content.password).toBe('second-password');
    expect(content.passwordHistory).toEqual(newerLogin.passwordHistory);
  });

  it('writes a new item with its kind, and no history', () => {
    const content = contentFor(undefined, emptyDraft('card'));
    expect(content.type).toBe('card');
    expect(content.number).toBe('');
    expect(content).not.toHaveProperty('passwordHistory');
  });
});

describe('what stops a save', () => {
  it('asks for a name', () => {
    expect(draftProblems({ ...emptyDraft('note'), title: '   ' })).toEqual(['name']);
    expect(draftProblems({ ...emptyDraft('note'), title: 'Notes' })).toEqual([]);
  });

  it('refuses a one-time code key Pass cannot read, a login’s or a custom field’s', () => {
    const login = { ...emptyDraft('login'), title: 'Bank' } as LoginDraft;
    expect(draftProblems({ ...login, totp: 'not a key!' })).toEqual(['totp']);
    expect(draftProblems({ ...login, totp: 'JBSWY3DPEHPK3PXP' })).toEqual([]);
    const withField = {
      ...login,
      fields: [{ id: 'code', kind: 'totp' as const, label: 'Code', value: 'otpauth://nope' }],
    };
    expect(draftProblems(withField)).toEqual(['totp']);
  });
});

describe('a new custom field', () => {
  it('gets an id of eight hex digits from the random source it is given', () => {
    expect(newFieldId(() => 10)).toBe('aaaaaaaa');
    expect(newFieldId(() => 0)).toMatch(/^0{8}$/);
  });
});
