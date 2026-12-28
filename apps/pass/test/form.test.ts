import {
  emptyItemContent,
  DEFAULT_GENERATOR_OPTIONS as emptyOptions,
} from '@ismou-workspace/pass-contracts/items';
import { describe, expect, it } from 'vitest';
import { finished, formErrors } from '../src/domain/form';
import { lastSet, toggleSet } from '../src/domain/generator-sets';
import { handOver, takeOver } from '../src/domain/handoff';
import { missingFromKey, newPasswordProblem } from '../src/domain/new-password';
import { quickCopy } from '../src/domain/quick-copy';

describe('the form', () => {
  it('names a login after its site and drops empty sites', () => {
    const login = { ...emptyItemContent('login'), urls: [' ', 'https://login.example.com'] };
    expect(finished(login)).toMatchObject({
      title: 'Example',
      urls: ['https://login.example.com'],
    });
  });

  it('asks for a title, a real month and year, and a setup key that works', () => {
    expect(formErrors(emptyItemContent('note'))).toEqual({ title: 'required' });
    const card = {
      ...emptyItemContent('card'),
      title: 'Visa',
      expiryMonth: '13',
      expiryYear: '26',
    };
    expect(formErrors(card)).toEqual({ expiryMonth: 'month', expiryYear: 'year' });
    const login = {
      ...emptyItemContent('login'),
      title: 'Bank',
      totp: '!!',
      fields: [{ id: 'a', kind: 'totp' as const, label: '', value: '!!' }],
    };
    expect(formErrors(login)).toEqual({ totp: 'key', fields: ['a'] });
  });

  it('copies a row’s password, number or email, nothing for a note', () => {
    expect(quickCopy({ ...emptyItemContent('card'), number: '4242' })).toEqual({
      kind: 'number',
      value: '4242',
    });
    expect(quickCopy(emptyItemContent('login'))).toBeUndefined();
    expect(quickCopy(emptyItemContent('note'))).toBeUndefined();
  });
});

describe('the master password', () => {
  it('is long, strong and typed twice', () => {
    expect(newPasswordProblem('short', 'short', 4, 3)).toBe('short');
    expect(newPasswordProblem('aaaaaaaaaa', 'aaaaaaaaaa', 1, 3)).toBe('weak');
    expect(newPasswordProblem('a long phrase', 'a long phrasf', 3, 3)).toBe('mismatch');
    expect(newPasswordProblem('a long phrase', 'a long phrase', 3, 3)).toBeNull();
  });

  it('counts what a recovery key still misses, spaces and dashes aside', () => {
    expect(missingFromKey('')).toBe(52);
    expect(missingFromKey('ABCD-EFGH ')).toBe(44);
    expect(missingFromKey('A'.repeat(52))).toBe(0);
  });
});

describe('the generator', () => {
  it('keeps its last set of characters on', () => {
    const only = {
      ...emptyOptions,
      uppercase: false,
      lowercase: true,
      digits: false,
      symbols: false,
    };
    expect(lastSet(only)).toBe('lowercase');
    expect(toggleSet(only, 'lowercase')).toEqual({});
    expect(toggleSet(only, 'digits')).toEqual({ digits: true });
  });

  it('hands a password to the form once', () => {
    handOver('s3cret');
    expect(takeOver()).toBe('s3cret');
    expect(takeOver()).toBeUndefined();
  });
});
