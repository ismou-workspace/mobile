import { describe, expect, it } from 'vitest';
import {
  appOf,
  type Caller,
  callerAddress,
  callerLabel,
  hostOf,
  isLinked,
  isPackageName,
  matchCaller,
  withCallerLink,
} from '../src/domain/linking';

const app: Caller = { packageName: 'com.example.shop' };
const web: Caller = { web: 'https://login.example.com' };

describe('package names and app addresses', () => {
  it('accepts Java-style package names only', () => {
    expect(isPackageName('com.example.shop')).toBe(true);
    expect(isPackageName('net.ismou.pass')).toBe(true);
    expect(isPackageName('single')).toBe(false);
    expect(isPackageName('com.example.class')).toBe(false);
    expect(isPackageName('com.example.1app')).toBe(false);
    expect(isPackageName('com..example')).toBe(false);
  });

  it('reads the package of an androidapp:// address', () => {
    expect(appOf('androidapp://com.example.shop')).toBe('com.example.shop');
    expect(appOf('  androidapp://com.example.shop ')).toBe('com.example.shop');
    expect(appOf('https://example.com')).toBeUndefined();
    expect(appOf('androidapp://bad name')).toBeUndefined();
  });
});

describe('hosts', () => {
  it('reads the host of a web address, www. aside', () => {
    expect(hostOf('https://www.Example.com/login')).toBe('example.com');
    expect(hostOf('example.com')).toBe('example.com');
    expect(hostOf('http://localhost:8080')).toBe('localhost');
  });

  it('refuses what is not a web address', () => {
    expect(hostOf('androidapp://com.example.shop')).toBeUndefined();
    expect(hostOf('ftp://example.com')).toBeUndefined();
    expect(hostOf('')).toBeUndefined();
  });
});

describe('whether a login already serves the caller', () => {
  it('links an app by its androidapp:// address', () => {
    expect(matchCaller(['androidapp://com.example.shop'], app)).toBe('linked');
    expect(matchCaller(['androidapp://com.example.other'], app)).toBe('none');
    expect(matchCaller(['https://example.com'], app)).toBe('none');
  });

  it('links a web page by its host, and a parent domain is related only', () => {
    expect(matchCaller(['https://login.example.com/a'], web)).toBe('linked');
    expect(matchCaller(['https://www.login.example.com'], web)).toBe('linked');
    expect(matchCaller(['https://example.com'], web)).toBe('related');
    expect(matchCaller(['https://shop.login.example.com'], web)).toBe('related');
    expect(matchCaller(['https://other.org'], web)).toBe('none');
    expect(matchCaller(['androidapp://com.example.shop'], web)).toBe('none');
  });

  it('is linked only when serving the caller exactly', () => {
    expect(isLinked(['androidapp://com.example.shop'], app)).toBe(true);
    expect(isLinked(['https://example.com'], web)).toBe(false);
  });

  it('adds the caller once, and only when it is not linked', () => {
    expect(withCallerLink(['https://other.org'], app)).toEqual([
      'https://other.org',
      'androidapp://com.example.shop',
    ]);
    expect(withCallerLink(['androidapp://com.example.shop'], app)).toEqual([
      'androidapp://com.example.shop',
    ]);
    expect(callerAddress(web)).toBe('https://login.example.com');
    expect(callerLabel(web)).toBe('login.example.com');
    expect(callerLabel(app)).toBe('com.example.shop');
  });
});
