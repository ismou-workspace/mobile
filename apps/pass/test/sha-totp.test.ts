/// <reference types="node" />
import { createHash, createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { hmac, sha1, sha256, sha512, toHex } from '../src/domain/sha';
import { base32Decode, formatCode, parseTotp, secondsLeft, totpCode } from '../src/domain/totp';

const ascii = (text: string) => Uint8Array.from(text, (char) => char.charCodeAt(0));

const bytes = (length: number, value: number) => new Uint8Array(length).fill(value);

describe('SHA-1 and SHA-256', () => {
  it('match the standard digests', () => {
    expect(toHex(sha1(ascii('abc')))).toBe('a9993e364706816aba3e25717850c26c9cd0d89d');
    expect(toHex(sha256(ascii('abc')))).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
    expect(toHex(sha256(new Uint8Array()))).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    );
  });

  it('hash messages over several blocks', () => {
    const message = ascii('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq');
    expect(toHex(sha1(message))).toBe('84983e441c3bd26ebaae4aa1f95129e5e54670f1');
    expect(toHex(sha256(message))).toBe(
      '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1',
    );
  });

  it('computes HMAC as RFC 2202 and RFC 4231 do', () => {
    const key = bytes(20, 0x0b);
    const data = ascii('Hi There');
    expect(toHex(hmac('SHA1', key, data))).toBe('b617318655057264e28bc0b6fb378c8ef146be00');
    expect(toHex(hmac('SHA256', key, data))).toBe(
      'b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7',
    );
  });

  it('hashes a key longer than a block first', () => {
    const longKey = bytes(131, 0xaa);
    const data = ascii('Test Using Larger Than Block-Size Key - Hash Key First');
    expect(toHex(hmac('SHA256', longKey, data))).toBe(
      '60e431591ee0b67f0d8a26aacbf5b77f8e0bc6213728c5140546040f0ee37f54',
    );
  });
});

describe('SHA-512', () => {
  it('matches the platform on messages of every length around the blocks', () => {
    for (const length of [0, 1, 3, 111, 112, 113, 127, 128, 129, 239, 240, 300]) {
      const message = Uint8Array.from({ length }, (_, i) => (i * 7 + 3) & 0xff);
      expect(toHex(sha512(message))).toBe(createHash('sha512').update(message).digest('hex'));
    }
  });

  it('computes HMAC as the platform does, long keys included', () => {
    for (const keyLength of [5, 64, 128, 200]) {
      const key = Uint8Array.from({ length: keyLength }, (_, i) => (i * 13 + 1) & 0xff);
      const data = ascii('Hi There, a message longer than nothing');
      expect(toHex(hmac('SHA512', key, data))).toBe(
        createHmac('sha512', key).update(data).digest('hex'),
      );
    }
  });
});

describe('TOTP (RFC 6238, Appendix B)', () => {
  it('gives the SHA-512 codes of the appendix', () => {
    const account = {
      secret: ascii('1234567890123456789012345678901234567890123456789012345678901234'),
      algorithm: 'SHA512' as const,
      digits: 8 as const,
      period: 30,
    };
    expect(totpCode(account, 59_000)).toBe('90693936');
    expect(totpCode(account, 1111111109_000)).toBe('25091201');
    expect(totpCode(account, 20000000000_000)).toBe('47863826');
  });

  const sha1Account = {
    secret: ascii('12345678901234567890'),
    algorithm: 'SHA1' as const,
    digits: 8 as const,
    period: 30,
  };
  const sha256Account = {
    secret: ascii('12345678901234567890123456789012'),
    algorithm: 'SHA256' as const,
    digits: 8 as const,
    period: 30,
  };

  const vectors: [number, string, string][] = [
    [59, '94287082', '46119246'],
    [1111111109, '07081804', '68084774'],
    [1111111111, '14050471', '67062674'],
    [1234567890, '89005924', '91819424'],
    [2000000000, '69279037', '90698825'],
    [20000000000, '65353130', '77737706'],
  ];

  it.each(vectors)('gives the codes at time %i', (seconds, sha1Code, sha256Code) => {
    expect(totpCode(sha1Account, seconds * 1000)).toBe(sha1Code);
    expect(totpCode(sha256Account, seconds * 1000)).toBe(sha256Code);
  });

  it('keeps the code for the whole step', () => {
    expect(totpCode(sha1Account, 59_000)).toBe(totpCode(sha1Account, 59_999));
    expect(totpCode(sha1Account, 60_000)).not.toBe(totpCode(sha1Account, 59_000));
  });

  it('counts the seconds left in the step', () => {
    expect(secondsLeft(30, 59_000)).toBe(1);
    expect(secondsLeft(30, 60_000)).toBe(30);
    expect(secondsLeft(30, 45_000)).toBe(15);
  });

  it('pads a six-digit code', () => {
    const account = { ...sha1Account, digits: 6 as const };
    expect(totpCode(account, 59_000)).toMatch(/^\d{6}$/);
    expect(formatCode('123456')).toBe('123 456');
    expect(formatCode('1234567')).toBe('1234 567');
  });
});

describe('parseTotp', () => {
  it('reads a base32 secret alone, with the defaults', () => {
    const account = parseTotp('gezd gnbv gy3t qojq gezd gnbv gy3t qojq');
    expect(account).toBeDefined();
    expect(Array.from(account?.secret ?? [])).toEqual(Array.from(ascii('12345678901234567890')));
    expect(account?.algorithm).toBe('SHA1');
    expect(account?.digits).toBe(6);
    expect(account?.period).toBe(30);
  });

  it('reads an otpauth address with its parameters', () => {
    const account = parseTotp(
      'otpauth://totp/Example:me%40example.com?secret=GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ&issuer=Example&algorithm=SHA256&digits=8&period=60',
    );
    expect(account?.algorithm).toBe('SHA256');
    expect(account?.digits).toBe(8);
    expect(account?.period).toBe(60);
  });

  it('refuses what it cannot compute', () => {
    expect(parseTotp('otpauth://hotp/Example?secret=GEZDGNBVGY3TQOJQ&counter=1')).toBeUndefined();
    expect(parseTotp('otpauth://totp/Example?issuer=none')).toBeUndefined();
    expect(parseTotp('otpauth://totp/E?secret=GEZDGNBVGY3TQOJQ&algorithm=MD5')).toBeUndefined();
    expect(parseTotp('otpauth://totp/E?secret=GEZDGNBVGY3TQOJQ&digits=5')).toBeUndefined();
    expect(parseTotp('not base32!')).toBeUndefined();
    expect(parseTotp('')).toBeUndefined();
  });

  it('decodes base32 as RFC 4648 does', () => {
    expect(Array.from(base32Decode('MZXW6===') ?? [])).toEqual(Array.from(ascii('foo')));
    expect(base32Decode('MZXW6')).toBeDefined();
  });
});
