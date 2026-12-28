import type { Vault } from '@ismou-workspace/mobile-pass-vault';
import {
  DEFAULT_SETTINGS,
  type DecryptedItem,
  type SettingsContent,
  SettingsContentSchema,
} from '@ismou-workspace/pass-contracts/items';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { AppState } from 'react-native';
import { decryptedItems } from '../domain/items';
import { vault } from './bridge';
import { useGate } from './vault-gate';

export interface VaultData {
  /** `null` until read. */
  items: DecryptedItem[] | null;
  vaults: Vault[];
  settings: SettingsContent;
  unreadable: number;
  offline: boolean;
  /** The items couldn't be read, and none were before. */
  failed: boolean;
  reload: () => Promise<void>;
  /** Saves the settings changed by `change` over the ones last read. */
  saveSettings: (change: (settings: SettingsContent) => SettingsContent) => Promise<void>;
}

interface Read {
  items: DecryptedItem[] | null;
  vaults: Vault[];
  settings: SettingsContent;
  unreadable: number;
  offline: boolean;
  failed: boolean;
}

const NOTHING: Read = {
  items: null,
  vaults: [],
  settings: DEFAULT_SETTINGS,
  unreadable: 0,
  offline: false,
  failed: false,
};

const DataContext = createContext<VaultData>({
  ...NOTHING,
  reload: async () => undefined,
  saveSettings: async () => undefined,
});

export const useVaultData = () => useContext(DataContext);

/** What is decrypted, for every screen: read while unlocked or browsing, forgotten on lock. */
export function VaultDataProvider({ children }: { children: ReactNode }) {
  const { unlocked, browsing } = useGate();
  const [read, setRead] = useState<Read>(NOTHING);
  const settings = useRef(DEFAULT_SETTINGS);
  // A read that finishes after a lock must not bring anything back.
  const generation = useRef(0);

  const reload = useCallback(async () => {
    const mine = ++generation.current;
    if (!unlocked && !browsing) {
      settings.current = DEFAULT_SETTINGS;
      setRead(NOTHING);
      return;
    }
    try {
      if (browsing) {
        const items = decryptedItems(await vault.indexedItems());
        if (mine === generation.current) setRead({ ...NOTHING, items });
        return;
      }
      const [list, vaults, raw] = await Promise.all([
        vault.listItems(),
        vault.listVaults(),
        // Offline, the settings can't be read: the defaults do until the server answers.
        vault.getSettings().catch(() => null),
      ]);
      if (mine !== generation.current) return;
      if (raw) settings.current = SettingsContentSchema.parse(raw);
      setRead({
        items: decryptedItems(list.items),
        vaults,
        settings: settings.current,
        unreadable: list.unreadable,
        offline: list.offline,
        failed: false,
      });
    } catch {
      if (mine === generation.current)
        setRead((last) => ({ ...last, failed: last.items === null }));
    }
  }, [unlocked, browsing]);

  useEffect(() => {
    void reload();
    const changed = vault.onVaultChanged(() => void reload());
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') void reload();
    });
    return () => {
      changed.remove();
      appState.remove();
    };
  }, [reload]);

  const saveSettings = useCallback(
    async (change: (current: SettingsContent) => SettingsContent) => {
      const next = change(settings.current);
      settings.current = next;
      setRead((last) => ({ ...last, settings: next }));
      await vault.saveSettings(next);
    },
    [],
  );

  return (
    <DataContext.Provider value={{ ...read, reload, saveSettings }}>
      {children}
    </DataContext.Provider>
  );
}
