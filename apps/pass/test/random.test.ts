import { beforeEach, describe, expect, it, vi } from 'vitest';

const bytes = vi.hoisted(() => ({ queue: [] as number[][] }));
vi.mock('expo-crypto', () => ({
  getRandomBytes: () => Uint8Array.from(bytes.queue.shift() ?? [0, 0, 0, 0]),
}));

import { cryptoRandomInt } from '../src/random';

beforeEach(() => {
  bytes.queue = [];
});

describe('cryptoRandomInt', () => {
  it('maps four random bytes (big-endian) into the range', () => {
    bytes.queue = [[0, 0, 0, 7]];
    expect(cryptoRandomInt(10)).toBe(7);
    bytes.queue = [[0, 0, 1, 0]];
    expect(cryptoRandomInt(10)).toBe(256 % 10);
  });

  it('redraws what would favour the low values (modulo bias)', () => {
    // For a bound of 10 the last 6 values of 2^32 are refused: 0xFFFFFFFF, then a fair one.
    bytes.queue = [
      [0xff, 0xff, 0xff, 0xff],
      [0, 0, 0, 3],
    ];
    expect(cryptoRandomInt(10)).toBe(3);
    expect(bytes.queue).toEqual([]);
  });

  it('can reach the bound’s last value, never the bound itself', () => {
    bytes.queue = [[0, 0, 0, 9]];
    expect(cryptoRandomInt(10)).toBe(9);
    bytes.queue = [[0, 0, 0, 10]];
    expect(cryptoRandomInt(10)).toBe(0);
  });

  it('refuses a bound that is not a whole number from 1 to 2^32', () => {
    for (const bad of [0, -1, 1.5, Number.NaN, 0x100000001]) {
      expect(() => cryptoRandomInt(bad), String(bad)).toThrow(RangeError);
    }
  });
});
