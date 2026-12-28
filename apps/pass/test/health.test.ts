/// <reference types="node" />
import { createHash } from 'node:crypto';
import { DEFAULT_SETTINGS, type Digest } from '@ismou-workspace/pass-contracts/items';
import { describe, expect, it } from 'vitest';
import { checkBreaches, itemAlert } from '../src/domain/health';
import { item } from './items';

const digest: Digest = async (algorithm, bytes) =>
  new Uint8Array(createHash(algorithm.replace('-', '').toLowerCase()).update(bytes).digest())
    .buffer;

const password = 'correct horse battery staple';
const first = item('1', { type: 'login', title: 'Bank', password });
const second = item('2', { type: 'login', title: 'Mail', password });

describe('health', () => {
  it('keeps what a breach check found, without the password, and only for the one checked', async () => {
    const sha = createHash('sha1').update(password).digest('hex').toUpperCase();
    const asked: string[] = [];
    const check = await checkBreaches([first], digest, async (prefix) => {
      asked.push(prefix);
      return `${sha.slice(5)}:7`;
    });
    expect(asked).toEqual([sha.slice(0, 5)]);
    expect(JSON.stringify(check)).not.toContain(password);
    const settings = { ...DEFAULT_SETTINGS, health: check };
    expect(await itemAlert(first, [first], settings, digest)).toEqual({
      kind: 'breached',
      count: 7,
    });
  });

  it('says a password used twice, then an easy one', async () => {
    expect(await itemAlert(first, [first, second], DEFAULT_SETTINGS, digest)).toEqual({
      kind: 'reused',
      others: [second],
    });
    const weak = item('3', { type: 'login', password: 'password' });
    expect(await itemAlert(weak, [weak], DEFAULT_SETTINGS, digest)).toMatchObject({
      kind: 'weak',
    });
  });
});
