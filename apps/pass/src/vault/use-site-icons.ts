import { useEffect, useState } from 'react';
import { vault } from './bridge';

/**
 * The file addresses of the sites' icons for `hosts`, by host: the cached ones, fetched first when they
 * are missing (the module answers none when the vault's icons are off). Read again when the hosts change.
 */
export function useSiteIcons(hosts: readonly string[]): Record<string, string> {
  const [icons, setIcons] = useState<Record<string, string>>({});
  const key = [...new Set(hosts)].sort().join(',');

  useEffect(() => {
    if (key === '') {
      setIcons({});
      return;
    }
    let current = true;
    vault
      .siteIcons(key.split(','))
      .then((next) => {
        if (current) setIcons(next);
      })
      .catch(() => {
        if (current) setIcons({});
      });
    return () => {
      current = false;
    };
  }, [key]);

  return icons;
}
