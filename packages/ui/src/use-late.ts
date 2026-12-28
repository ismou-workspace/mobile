import { useEffect, useState } from 'react';

/** `true` after a short wait: nothing is shown for what answers at once. */
export function useLate(after = 150): boolean {
  const [late, setLate] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLate(true), after);
    return () => clearTimeout(timer);
  }, [after]);
  return late;
}
