import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SETTINGS,
  hostOf,
  neverSaveOf,
  patchSettings,
  settingsOf,
} from '../src/domain/settings';

describe('hostOf', () => {
  it('reads the host of a typed site, whatever was typed around it', () => {
    expect(hostOf('  Example.COM ')).toBe('example.com');
    expect(hostOf('https://shop.example.fr/cart?x=1')).toBe('shop.example.fr');
    expect(hostOf('example.com/login')).toBe('example.com');
  });

  it('refuses what is not a host', () => {
    expect(hostOf('')).toBe('');
    expect(hostOf('localhost')).toBe('');
    expect(hostOf('not a site')).toBe('');
  });
});

describe('settingsOf', () => {
  it('reads the defaults when the vault has none of the new settings', () => {
    const settings = settingsOf({});
    expect(settings.siteIcons).toBe(true);
    expect(settings.signUpEmail).toBe('');
    expect(settings.neverSave).toEqual([]);
    expect(settings.autoLockMinutes).toBe(DEFAULT_SETTINGS.autoLockMinutes);
  });

  it('keeps a stored site-icons choice, and ignores a non-boolean one', () => {
    expect(settingsOf({ siteIcons: false }).siteIcons).toBe(false);
    expect(settingsOf({ siteIcons: 'no' }).siteIcons).toBe(true);
  });
});

describe('neverSaveOf', () => {
  it('keeps the strings once each, and drops anything else', () => {
    expect(neverSaveOf(['a.test', 'a.test', 3, '', null, 'b.test'])).toEqual(['a.test', 'b.test']);
  });

  it('reads nothing from a value that is not a list', () => {
    expect(neverSaveOf('a.test')).toEqual([]);
    expect(neverSaveOf(undefined)).toEqual([]);
  });
});

describe('patchSettings', () => {
  it('keeps every key the app does not know, and writes the settings it changed', () => {
    const raw = {
      autoLockMinutes: 15,
      futureKey: { keep: true },
      generator: { kind: 'password', x: 1 },
    };
    const patched = patchSettings(raw, {
      ...settingsOf(raw),
      siteIcons: false,
      neverSave: ['c.test'],
    });
    expect(patched.futureKey).toEqual({ keep: true });
    expect(patched.generator).toMatchObject({ kind: 'password', x: 1 });
    expect(patched.siteIcons).toBe(false);
    expect(patched.neverSave).toEqual(['c.test']);
  });
});
