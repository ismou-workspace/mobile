import { describe, expect, it } from 'vitest';
import { isLocalHost, parseAddress } from '../src/address';

describe('a server address as typed', () => {
  it('gets https when it names no scheme', () => {
    expect(parseAddress(' ismou.example.org/ ')).toEqual({
      url: 'https://ismou.example.org',
      insecure: 'no',
    });
    expect(parseAddress('HTTPS://ismou.example.org:8443')).toEqual({
      url: 'https://ismou.example.org:8443',
      insecure: 'no',
    });
  });

  it('says what is wrong with it', () => {
    expect(parseAddress('  ')).toEqual({ error: 'empty' });
    for (const typed of ['my server', 'ftp://x.org', 'a@b.org', 'x.org?y']) {
      expect(parseAddress(typed)).toEqual({ error: 'invalid' });
    }
  });

  it('tells http at home from http on the way', () => {
    expect(parseAddress('http://192.168.1.4')).toMatchObject({ insecure: 'local' });
    expect(parseAddress('http://nas:8080')).toMatchObject({ insecure: 'local' });
    expect(parseAddress('http://ismou.example.org')).toMatchObject({ insecure: 'public' });
  });

  it('knows the local network', () => {
    for (const host of ['10.0.0.2', '172.16.0.1', 'box.lan', 'nas.local', '[::1]', '[fd12::1]']) {
      expect(isLocalHost(host)).toBe(true);
    }
    for (const host of ['8.8.8.8', '172.32.0.1', 'example.org', '[2001:db8::1]']) {
      expect(isLocalHost(host)).toBe(false);
    }
  });
});
