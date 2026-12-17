/*
 * The sites an item shows an icon for: a login's first web address, its host. The app sends only a
 * plausible public host name (two or more labels, no IP address, no port); Pass' server decides the
 * rest and answers 404 for a site it won't serve, so a host the check lets through costs nothing.
 */
import { hostOf } from './linking';

const HOST_LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

/** Whether a host is a plausible public site: labels of letters, digits and hyphens, at least two, no IP. */
export function isSiteIconHost(host: string): boolean {
  if (host.length > 253) return false;
  const labels = host.split('.');
  if (labels.length < 2) return false;
  if (labels.every((label) => /^\d+$/.test(label))) return false;
  return labels.every((label) => HOST_LABEL.test(label));
}

/** The host of a login's icon: its first web address's host, when the host is a plausible site. */
export function iconHostOf(urls: readonly string[]): string | undefined {
  for (const url of urls) {
    const host = hostOf(url);
    if (host) return isSiteIconHost(host) ? host : undefined;
  }
  return undefined;
}
