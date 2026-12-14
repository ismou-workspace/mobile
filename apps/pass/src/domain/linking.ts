/*
 * Who is asking for an item (the caller of the picker), and whether a login already serves it. The
 * rules are the pass repository's (`contracts/src/vault/matching.ts`): an Android app is named by
 * `androidapp://<package>` in a login's addresses, a site by its host. The web's matching here is
 * the host alone (`www.` aside), not the extension's registrable-domain rules.
 */

/** The caller of a picker: an Android app (its package) or a web page (its origin). */
export type Caller = { packageName: string } | { web: string };

const APP_SCHEME = 'androidapp://';

const PACKAGE_SEGMENT = /^[A-Za-z_][A-Za-z0-9_]*$/;

const JAVA_RESERVED_WORDS = new Set([
  'abstract',
  'assert',
  'boolean',
  'break',
  'byte',
  'case',
  'catch',
  'char',
  'class',
  'const',
  'continue',
  'default',
  'do',
  'double',
  'else',
  'enum',
  'extends',
  'false',
  'final',
  'finally',
  'float',
  'for',
  'goto',
  'if',
  'implements',
  'import',
  'instanceof',
  'int',
  'interface',
  'long',
  'native',
  'new',
  'null',
  'package',
  'private',
  'protected',
  'public',
  'return',
  'short',
  'static',
  'strictfp',
  'super',
  'switch',
  'synchronized',
  'this',
  'throw',
  'throws',
  'transient',
  'true',
  'try',
  'void',
  'volatile',
  'while',
]);

/** An Android package name: at least two segments, each a Java identifier that isn't a keyword. */
export function isPackageName(name: string): boolean {
  const segments = name.split('.');
  return (
    segments.length >= 2 &&
    segments.every((segment) => PACKAGE_SEGMENT.test(segment) && !JAVA_RESERVED_WORDS.has(segment))
  );
}

/** The Android app an `androidapp://<package>` address names; `undefined` for anything else. */
export function appOf(address: string): string | undefined {
  const value = address.trim();
  if (!value.startsWith(APP_SCHEME)) return undefined;
  const name = value.slice(APP_SCHEME.length);
  return isPackageName(name) ? name : undefined;
}

/** The host a web address names, `www.` aside; `undefined` for anything that isn't http(s). */
export function hostOf(address: string): string | undefined {
  const value = address.trim();
  if (!value) return undefined;
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    return undefined;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return undefined;
  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  return host || undefined;
}

/** What a picker shows for its caller: the app's package, or the web page's host. */
export function callerLabel(caller: Caller): string {
  if ('packageName' in caller) return caller.packageName;
  return hostOf(caller.web) ?? caller.web;
}

/** The address a login takes for its caller when it is linked: `androidapp://…` or the origin. */
export function callerAddress(caller: Caller): string {
  if ('packageName' in caller) return `${APP_SCHEME}${caller.packageName}`;
  return caller.web;
}

/** How a login's addresses relate to the caller: serving it, related by a parent domain, or not. */
export type CallerMatch = 'linked' | 'related' | 'none';

/**
 * Whether a login already serves the caller: an `androidapp://` address of its package, or the
 * caller's host among its addresses. `related` is a host one domain away (`login.example.com` for
 * `example.com`): offered first, but not linked yet.
 */
export function matchCaller(urls: readonly string[], caller: Caller): CallerMatch {
  if ('packageName' in caller) {
    return urls.some((url) => appOf(url) === caller.packageName) ? 'linked' : 'none';
  }
  const host = hostOf(caller.web);
  if (!host) return 'none';
  let related = false;
  for (const url of urls) {
    const other = hostOf(url);
    if (!other) continue;
    if (other === host) return 'linked';
    if (other.endsWith(`.${host}`) || host.endsWith(`.${other}`)) related = true;
  }
  return related ? 'related' : 'none';
}

/** Whether a login already serves the caller (see `matchCaller`): the "always" choice is then moot. */
export function isLinked(urls: readonly string[], caller: Caller): boolean {
  return matchCaller(urls, caller) === 'linked';
}

/** A login's addresses with the caller's added, when it isn't linked yet. */
export function withCallerLink(urls: readonly string[], caller: Caller): string[] {
  return isLinked(urls, caller) ? [...urls] : [...urls, callerAddress(caller)];
}
