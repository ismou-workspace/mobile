const LETTER_OR_DIGIT = /[\p{L}\p{N}]/u;

/**
 * The letter a title's tile shows: its first letter or digit, uppercase; `?` when it has neither.
 */
export function letterOf(title: string): string {
  const chars = Array.from(title.trim());
  const found = chars.find((char) => LETTER_OR_DIGIT.test(char)) ?? chars[0];
  return found ? found.toUpperCase() : '?';
}

/**
 * The index, in [0, count), of the colour a title's tile takes. The same title (whatever its case
 * or surrounding spaces) always takes the same index.
 */
export function markColorIndex(title: string, count: number): number {
  if (!Number.isInteger(count) || count < 1) {
    throw new RangeError(`markColorIndex: count must be a positive integer, got ${count}`);
  }
  // FNV-1a, 32 bits: enough to spread titles over a short palette.
  let hash = 0x811c9dc5;
  for (const char of title.trim().toLowerCase()) {
    hash ^= char.codePointAt(0) ?? 0;
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0) % count;
}
