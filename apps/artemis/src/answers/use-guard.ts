import { useEffect, useState } from 'react';

/** No touch agrees to anything during the first moments a card shows. */
const GUARD_MS = 500;

export function useGuard(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), GUARD_MS);
    return () => clearTimeout(timer);
  }, []);
  return ready;
}
