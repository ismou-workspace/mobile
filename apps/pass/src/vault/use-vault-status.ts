import type { VaultStatus } from '@ismou-workspace/mobile-pass-vault';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { vault } from './bridge';

/** How often the status is read again while the app is open: the vault locks itself meanwhile. */
const STATUS_INTERVAL_MS = 20_000;

/**
 * The vault's state, read again when the app comes back, when the vault changes and on a timer. `failed`:
 * it couldn't be read and nothing was before (no server, nothing kept on the phone).
 */
export function useVaultStatus() {
  const [status, setStatus] = useState<VaultStatus | null>(null);
  const [failed, setFailed] = useState(false);
  const refresh = useCallback(async () => {
    try {
      setStatus(await vault.getStatus());
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh();
    });
    const changed = vault.onVaultChanged(() => void refresh());
    const timer = setInterval(() => void refresh(), STATUS_INTERVAL_MS);
    return () => {
      appState.remove();
      changed.remove();
      clearInterval(timer);
    };
  }, [refresh]);

  return { status, failed, refresh };
}
