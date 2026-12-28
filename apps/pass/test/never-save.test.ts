import { DEFAULT_SETTINGS } from '@ismou-workspace/pass-contracts/items';
import { describe, expect, it } from 'vitest';
import { neverSaveFor, saveAgainOn } from '../src/domain/never-save';

describe('never save on', () => {
  it('lists a page by its host and an app by its package, once', () => {
    let settings = neverSaveFor(DEFAULT_SETTINGS, { web: 'https://login.example.com' });
    settings = neverSaveFor(settings, { web: 'https://login.example.com' });
    settings = neverSaveFor(settings, { packageName: 'com.example.bank', label: 'Bank' });
    expect(settings.neverSave).toEqual(['login.example.com']);
    expect(settings.neverSaveApps).toEqual(['com.example.bank']);
  });

  it('offers saving again where an entry is removed', () => {
    const settings = { ...DEFAULT_SETTINGS, neverSave: ['a.org'], neverSaveApps: ['com.a'] };
    expect(saveAgainOn(settings, { site: 'a.org' }).neverSave).toEqual([]);
    expect(saveAgainOn(settings, { app: 'com.a' }).neverSaveApps).toEqual([]);
  });
});
