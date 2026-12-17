import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import type { Raw } from '../domain/items';
import { settingsOf, type VaultSettings } from '../domain/settings';
import { type VaultItem, type VaultStatus, vault } from './bridge';

/** How often the status is read again while the app is open: the vault locks itself meanwhile. */
const STATUS_INTERVAL_MS = 20_000;

/** The vault's state, read again when the app comes back, when the vault changes and on a timer. */
export function useVaultStatus(): { status: VaultStatus | null; refresh: () => Promise<void> } {
  const [status, setStatus] = useState<VaultStatus | null>(null);
  const refresh = useCallback(async () => {
    try {
      setStatus(await vault.getStatus());
    } catch {
      // The module can't say: the gate keeps showing the last state it had.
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

  return { status, refresh };
}

/**
 * The vault's items, read when the vault changes and when `reload` is called (after a write); `null`
 * until they are read, or while the vault is locked.
 */
export function useVaultItems(enabled: boolean): {
  items: VaultItem[] | null;
  reload: () => void;
} {
  const [items, setItems] = useState<VaultItem[] | null>(null);
  const [generation, setGeneration] = useState(0);
  const reload = useCallback(() => setGeneration((count) => count + 1), []);

  useEffect(() => {
    if (!enabled) {
      setItems(null);
      return;
    }
    let current = true;
    vault
      .listItems()
      .then((next) => {
        if (current) setItems(next);
      })
      .catch(() => {
        if (current) setItems(null);
      });
    return () => {
      current = false;
    };
  }, [enabled, generation]);

  useEffect(() => {
    const changed = vault.onVaultChanged(reload);
    return () => changed.remove();
  }, [reload]);

  return { items, reload };
}

/*
 * The vault's settings, shared by every screen that reads them: the last ones read are shown at once, and
 * read again in the background (a read goes to the server), so a screen never waits for them to appear.
 * Locking forgets them.
 */
let sharedRaw: Raw | null = null;
const listeners = new Set<(raw: Raw | null) => void>();

function publishSettings(raw: Raw | null) {
  sharedRaw = raw;
  for (const listener of listeners) listener(raw);
}

async function readSettings() {
  try {
    publishSettings(await vault.getSettings());
  } catch {
    // Kept as they were: a failed read is not a reason to hide what was shown.
  }
}

/** The settings of the vault, and the content they came from (kept whole for a save). */
export function useVaultSettings(enabled: boolean): {
  raw: Raw | null;
  settings: VaultSettings | null;
  reload: () => Promise<void>;
} {
  const [raw, setRaw] = useState<Raw | null>(sharedRaw);

  useEffect(() => {
    listeners.add(setRaw);
    return () => {
      listeners.delete(setRaw);
    };
  }, []);

  useEffect(() => {
    if (enabled) void readSettings();
    else publishSettings(null);
  }, [enabled]);

  const settings = useMemo(() => (raw ? settingsOf(raw) : null), [raw]);
  return { raw, settings, reload: readSettings };
}
