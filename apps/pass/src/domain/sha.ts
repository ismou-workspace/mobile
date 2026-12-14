/*
 * SHA-1, SHA-256 and HMAC over bytes, in plain TypeScript: what the second-factor codes need.
 * Hermes has no `crypto.subtle`, and these run in the unit tests too. Checked against the standard
 * vectors (FIPS 180, RFC 6238 in `totp.ts`).
 */

export type HashName = 'SHA1' | 'SHA256';

const BLOCK_SIZE = 64;

const rotl = (x: number, n: number): number => ((x << n) | (x >>> (32 - n))) >>> 0;
const rotr = (x: number, n: number): number => ((x >>> n) | (x << (32 - n))) >>> 0;

/** The message padded to whole 64-byte blocks: a 1 bit, zeros, its length in bits (big-endian). */
function padded(message: Uint8Array): Uint8Array {
  const bitLength = message.length * 8;
  const total = Math.ceil((message.length + 9) / BLOCK_SIZE) * BLOCK_SIZE;
  const out = new Uint8Array(total);
  out.set(message);
  out[message.length] = 0x80;
  const view = new DataView(out.buffer);
  view.setUint32(total - 8, Math.floor(bitLength / 0x100000000));
  view.setUint32(total - 4, bitLength >>> 0);
  return out;
}

function wordsToBytes(words: readonly number[]): Uint8Array {
  const out = new Uint8Array(words.length * 4);
  const view = new DataView(out.buffer);
  words.forEach((word, index) => {
    view.setUint32(index * 4, word >>> 0);
  });
  return out;
}

/** The primes, from which the SHA-256 constants are derived (their roots' fractions). */
const PRIMES: readonly number[] = (() => {
  const list: number[] = [];
  for (let n = 2; list.length < 64; n++) {
    if (list.every((prime) => n % prime !== 0)) list.push(n);
  }
  return list;
})();

/** The first 32 bits of a number's fractional part. */
const fraction32 = (x: number): number => Math.floor((x - Math.floor(x)) * 0x100000000) >>> 0;

const SHA256_K: readonly number[] = PRIMES.map((prime) => fraction32(Math.cbrt(prime)));
const SHA256_H0: readonly number[] = PRIMES.slice(0, 8).map((prime) =>
  fraction32(Math.sqrt(prime)),
);

export function sha1(message: Uint8Array): Uint8Array {
  const data = padded(message);
  const view = new DataView(data.buffer);
  const h = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0];
  const w = new Array<number>(80);
  for (let offset = 0; offset < data.length; offset += BLOCK_SIZE) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(offset + 4 * i);
    for (let i = 16; i < 80; i++) w[i] = rotl(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1);
    let a = h[0];
    let b = h[1];
    let c = h[2];
    let d = h[3];
    let e = h[4];
    for (let i = 0; i < 80; i++) {
      let f: number;
      let k: number;
      if (i < 20) {
        f = (b & c) | (~b & d);
        k = 0x5a827999;
      } else if (i < 40) {
        f = b ^ c ^ d;
        k = 0x6ed9eba1;
      } else if (i < 60) {
        f = (b & c) | (b & d) | (c & d);
        k = 0x8f1bbcdc;
      } else {
        f = b ^ c ^ d;
        k = 0xca62c1d6;
      }
      const temp = (rotl(a, 5) + (f >>> 0) + e + k + w[i]) >>> 0;
      e = d;
      d = c;
      c = rotl(b, 30);
      b = a;
      a = temp;
    }
    h[0] = (h[0] + a) >>> 0;
    h[1] = (h[1] + b) >>> 0;
    h[2] = (h[2] + c) >>> 0;
    h[3] = (h[3] + d) >>> 0;
    h[4] = (h[4] + e) >>> 0;
  }
  return wordsToBytes(h);
}

export function sha256(message: Uint8Array): Uint8Array {
  const data = padded(message);
  const view = new DataView(data.buffer);
  const h = [...SHA256_H0];
  const w = new Array<number>(64);
  for (let offset = 0; offset < data.length; offset += BLOCK_SIZE) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(offset + 4 * i);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, hh] = h as [
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    for (let i = 0; i < 64; i++) {
      const sum1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const choice = (e & f) ^ (~e & g);
      const temp1 = (hh + (sum1 >>> 0) + (choice >>> 0) + SHA256_K[i] + w[i]) >>> 0;
      const sum0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const majority = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = ((sum0 >>> 0) + (majority >>> 0)) >>> 0;
      hh = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }
    [a, b, c, d, e, f, g, hh].forEach((value, index) => {
      h[index] = (h[index] + value) >>> 0;
    });
  }
  return wordsToBytes(h);
}

const HASHES: Record<HashName, (message: Uint8Array) => Uint8Array> = {
  SHA1: sha1,
  SHA256: sha256,
};

/** HMAC: the hash of the key XOR'd outer, over the hash of the key XOR'd inner, and the message. */
export function hmac(hash: HashName, key: Uint8Array, message: Uint8Array): Uint8Array {
  const digest = HASHES[hash];
  const keyBlock = new Uint8Array(BLOCK_SIZE);
  keyBlock.set(key.length > BLOCK_SIZE ? digest(key) : key);
  const inner = new Uint8Array(BLOCK_SIZE + message.length);
  inner.set(keyBlock.map((byte) => byte ^ 0x36));
  inner.set(message, BLOCK_SIZE);
  const innerDigest = digest(inner);
  const outer = new Uint8Array(BLOCK_SIZE + innerDigest.length);
  outer.set(keyBlock.map((byte) => byte ^ 0x5c));
  outer.set(innerDigest, BLOCK_SIZE);
  return digest(outer);
}

/** Lowercase hex of bytes (the tests compare digests with the standard's). */
export function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}
