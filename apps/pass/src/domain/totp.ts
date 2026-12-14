/*
 * RFC 6238 one-time codes (TOTP), from an `otpauth://totp/` address or a base32 secret alone: no
 * network, no clock but the one given. The SHA-1 and SHA-256 variants; SHA-512 is not supported
 * (`parseTotp` says so by returning nothing).
 */
import { type HashName, hmac } from './sha';

export interface TotpAccount {
  secret: Uint8Array;
  algorithm: HashName;
  digits: 6 | 7 | 8;
  /** Seconds a code lasts. */
  period: number;
}

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

/** A base32 secret's bytes, or `undefined` when it isn't base32 (spaces and dashes are allowed). */
export function base32Decode(input: string): Uint8Array | undefined {
  const clean = input.toUpperCase().replace(/[\s-]/g, '').replace(/=+$/, '');
  if (!clean || /[^A-Z2-7]/.test(clean)) return undefined;
  const bytes: number[] = [];
  let buffer = 0;
  let bits = 0;
  for (const char of clean) {
    buffer = ((buffer << 5) | BASE32.indexOf(char)) & 0xfff;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((buffer >>> bits) & 0xff);
    }
  }
  return Uint8Array.from(bytes);
}

/** The account an `otpauth://totp/` address or a bare base32 secret describes; `undefined` if none. */
export function parseTotp(input: string): TotpAccount | undefined {
  const value = input.trim();
  if (!/^otpauth:\/\//i.test(value)) {
    const secret = base32Decode(value);
    return secret ? { secret, algorithm: 'SHA1', digits: 6, period: 30 } : undefined;
  }
  const type = value.slice('otpauth://'.length).split(/[/?]/)[0]?.toLowerCase();
  if (type !== 'totp') return undefined;
  const params = queryOf(value);
  if (!params) return undefined;
  const secret = base32Decode(params.get('secret') ?? '');
  if (!secret) return undefined;
  const algorithm = (params.get('algorithm') ?? 'SHA1').toUpperCase();
  if (algorithm !== 'SHA1' && algorithm !== 'SHA256') return undefined;
  const digits = Number(params.get('digits') ?? '6');
  if (digits !== 6 && digits !== 7 && digits !== 8) return undefined;
  const period = Number(params.get('period') ?? '30');
  if (!Number.isInteger(period) || period < 1) return undefined;
  return { secret, algorithm, digits, period };
}

/** The query parameters of an address, decoded; `undefined` when one is malformed. */
function queryOf(address: string): Map<string, string> | undefined {
  const params = new Map<string, string>();
  const start = address.indexOf('?');
  if (start < 0) return params;
  try {
    for (const pair of address.slice(start + 1).split('&')) {
      if (!pair) continue;
      const equals = pair.indexOf('=');
      const key = decodeURIComponent(equals < 0 ? pair : pair.slice(0, equals)).toLowerCase();
      const value = equals < 0 ? '' : pair.slice(equals + 1).replace(/\+/g, ' ');
      params.set(key, decodeURIComponent(value));
    }
  } catch {
    return undefined;
  }
  return params;
}

/** The code at `timeMillis` (RFC 6238: the counter of 30-second steps, HOTP's dynamic truncation). */
export function totpCode(account: TotpAccount, timeMillis: number): string {
  const counter = Math.floor(Math.floor(timeMillis / 1000) / account.period);
  const message = new Uint8Array(8);
  const view = new DataView(message.buffer);
  view.setUint32(0, Math.floor(counter / 0x100000000));
  view.setUint32(4, counter >>> 0);
  const mac = hmac(account.algorithm, account.secret, message);
  const offset = mac[mac.length - 1] & 0x0f;
  const binary =
    (mac[offset] & 0x7f) * 0x1000000 +
    (mac[offset + 1] << 16) +
    (mac[offset + 2] << 8) +
    mac[offset + 3];
  return String(binary % 10 ** account.digits).padStart(account.digits, '0');
}

/** Seconds until the code at `timeMillis` changes: from `period` down to 1. */
export function secondsLeft(period: number, timeMillis: number): number {
  return period - (Math.floor(timeMillis / 1000) % period);
}

/** A code with a space in its middle (`123 456`), as people read it. */
export function formatCode(code: string): string {
  const half = Math.ceil(code.length / 2);
  return `${code.slice(0, half)} ${code.slice(half)}`;
}
