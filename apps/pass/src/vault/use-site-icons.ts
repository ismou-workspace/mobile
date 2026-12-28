import { useEffect, useState } from 'react';
import { vault } from './bridge';

/** How long to wait before asking again for icons still being fetched, then twice as long, up to this many times. */
const RETRY_FIRST_MS = 1_500;
const RETRY_MAX = 6;

/**
 * The file addresses of the sites' icons for `hosts`, by host: the cached ones at once, the rest as the
 * vault module fetches them in the background (it answers none when the vault's icons are off). Asked again,
 * with growing pauses, while some are still on their way.
 */
export function useSiteIcons(hosts: readonly string[]): Record<string, string> {
  const [icons, setIcons] = useState<Record<string, string>>({});
  const key = [...new Set(hosts)].sort().join(',');

  useEffect(() => {
    if (key === '') {
      setIcons({});
      return;
    }
    const wanted = key.split(',');
    let current = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ask = (attempt: number) => {
      vault
        .siteIcons(wanted)
        .then((answer) => {
          if (!current) return;
          setIcons(answer.icons);
          if (answer.pending > 0 && attempt < RETRY_MAX) {
            timer = setTimeout(() => ask(attempt + 1), RETRY_FIRST_MS * 2 ** attempt);
          }
        })
        .catch(() => {
          if (current) setIcons({});
        });
    };
    ask(0);
    return () => {
      current = false;
      if (timer) clearTimeout(timer);
    };
  }, [key]);

  return icons;
}
