import { describe, expect, it } from 'vitest';
import { iconHostOf, isSiteIconHost } from '../src/domain/sites';

describe('isSiteIconHost', () => {
  it('accepts public site names', () => {
    expect(isSiteIconHost('example.com')).toBe(true);
    expect(isSiteIconHost('login.example.co.uk')).toBe(true);
  });

  it('refuses IP addresses, local names, and anything not a name', () => {
    expect(isSiteIconHost('192.168.0.1')).toBe(false);
    expect(isSiteIconHost('localhost')).toBe(false);
    expect(isSiteIconHost('exa mple.com')).toBe(false);
    expect(isSiteIconHost('-bad.com')).toBe(false);
  });
});

describe('iconHostOf', () => {
  it('takes the first web address of a login', () => {
    expect(iconHostOf(['androidapp://net.x.y', 'https://www.example.com/login'])).toBe(
      'example.com',
    );
  });

  it('has no icon when the first address is not a site', () => {
    expect(iconHostOf(['androidapp://net.x.y'])).toBeUndefined();
    expect(iconHostOf([])).toBeUndefined();
  });
});
