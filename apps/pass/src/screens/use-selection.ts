import type { DecryptedItem } from '@ismou-workspace/pass-contracts/items';
import { useCallback, useState } from 'react';

/** The items picked in a list: a long press starts it, the selection bar acts on them. */
export function useSelection(items: readonly DecryptedItem[]) {
  const [ids, setIds] = useState<ReadonlySet<string>>(new Set());
  const toggle = useCallback((id: string) => {
    setIds((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }, []);
  const clear = useCallback(() => setIds(new Set()), []);
  const chosen = items.filter((item) => ids.has(item.id));
  return { ids, chosen, active: chosen.length > 0, toggle, clear };
}

export type Selection = ReturnType<typeof useSelection>;
