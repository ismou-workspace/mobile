import { appOf, hostOf, matchApp, matchSite } from '@ismou-workspace/pass-contracts/items';

/** Who asks the picker for an item: an Android app (its package) or a web page (its origin). */
export type Caller = { packageName: string; label?: string } | { web: string };

/** What the picker names its caller: the app's name, or the page's host. */
export function callerLabel(caller: Caller): string {
  if ('packageName' in caller) return caller.label || caller.packageName;
  return hostOf(caller.web) || caller.web;
}

/** The address a login takes to be linked to the caller: `androidapp://…` or the origin. */
export function callerAddress(caller: Caller): string {
  return 'packageName' in caller ? `androidapp://${caller.packageName}` : caller.web;
}

/** Whether one of a login's addresses serves the caller (an HTTPS login never serves an HTTP page). */
export function servesCaller(urls: readonly string[], caller: Caller): boolean {
  if ('packageName' in caller) return matchApp(urls, caller.packageName);
  return urls.some((url) => matchSite(url, caller.web) > 0);
}

/** A login's addresses with the caller's added, when none serves it yet. */
export function withCallerLink(urls: readonly string[], caller: Caller): string[] {
  if (servesCaller(urls, caller)) return [...urls];
  const address = callerAddress(caller);
  // An app's package name that no address can carry adds nothing.
  if ('packageName' in caller && appOf(address) === undefined) return [...urls];
  return [...urls, address];
}
