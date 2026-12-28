import { useCapabilities } from '@ismou-workspace/artemis-contracts/client';
import { useEffect } from 'react';

const LOOK_AGAIN_MS = 15_000;

/** The server doesn't answer: looked at again until it does. */
export function useOffline(): boolean {
  const { isError, isRefetchError, refetch } = useCapabilities();
  const offline = isError || isRefetchError;
  useEffect(() => {
    if (!offline) return;
    const timer = setInterval(() => void refetch(), LOOK_AGAIN_MS);
    return () => clearInterval(timer);
  }, [offline, refetch]);
  return offline;
}
