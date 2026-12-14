import { getRandomBytes } from 'expo-crypto';

/**
 * A uniform integer in `[0, max)` from the platform's CSPRNG (`expo-crypto`), by rejection so that
 * no value is favoured. For the generator; never `Math.random`.
 */
export function cryptoRandomInt(max: number): number {
  if (!Number.isInteger(max) || max < 1 || max > 0x100000000) {
    throw new RangeError('cryptoRandomInt: the bound must be an integer from 1 to 2^32.');
  }
  const limit = Math.floor(0x100000000 / max) * max;
  for (;;) {
    const bytes = getRandomBytes(4);
    const value = ((bytes[0] << 24) >>> 0) + (bytes[1] << 16) + (bytes[2] << 8) + bytes[3];
    if (value < limit) return value % max;
  }
}
