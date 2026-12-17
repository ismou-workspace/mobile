import { Loading, useColors } from '@ismou-workspace/mobile-ui';
import { useRouter } from 'expo-router';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { StyleSheet, View } from 'react-native';
import { SetupScreen } from '../screens/setup';
import { UnlockScreen } from '../screens/unlock';
import { type VaultStatus, vault } from './bridge';
import { useVaultStatus } from './use-vault';

/** How often a touch is passed on to the vault: it resets the idle time the auto-lock counts. */
const TOUCH_INTERVAL_MS = 30_000;

/** An unlock the app asked for: the item to open once the vault is open, if any. `{}` for a flow's unlock. */
type UnlockRequest = { itemId?: string };

interface VaultState {
  status: VaultStatus | null;
  refresh: () => Promise<void>;
  /** The vault is locked but its suggestion index is on: the items list is shown, read-only, over the lock. */
  browsable: boolean;
  /** Asks for the unlock; `itemId` is opened once the vault is open. */
  requestUnlock: (itemId?: string) => void;
}

const VaultContext = createContext<VaultState>({
  status: null,
  refresh: async () => undefined,
  browsable: false,
  requestUnlock: () => undefined,
});

/** The vault's state, as the gate has it: the screens read it, the gate keeps it. */
export function useVault(): VaultState {
  return useContext(VaultContext);
}

/**
 * The vault's state over the whole app: the setup until a vault exists, the unlock while it is locked. A
 * locked vault with its suggestion index on shows the items list instead (`browsable`): the unlock comes
 * when an item is opened, or when a system flow needs the vault. The app stays mounted under them, so
 * the picker opened by the system comes back as it was. Also runs the system's flows: a picker goes to
 * its route, an unlock is completed once the vault is open.
 */
export function VaultGate({ children }: { children: ReactNode }) {
  const colors = useColors();
  const router = useRouter();
  const { status, refresh } = useVaultStatus();
  // The recovery key is shown after the setup: the vault is open by then, but the screen stays.
  const [recoveryKey, setRecoveryKey] = useState<string | null>(null);
  const [indexOn, setIndexOn] = useState(false);
  const [unlockRequest, setUnlockRequest] = useState<UnlockRequest | null>(null);
  const lastTouch = useRef(0);
  const state = status?.state;

  useEffect(() => {
    if (state !== 'locked') return;
    vault
      .suggestionsEnabled()
      .then(setIndexOn)
      .catch(() => setIndexOn(false));
  }, [state]);

  const runFlow = useCallback(async () => {
    const flow = await vault.pendingFlow().catch(() => null);
    if (!flow) return;
    if (flow.kind === 'pick') {
      router.navigate('/picker');
    } else if (state === 'unlocked') {
      await vault.completeUnlock().catch(() => undefined);
    } else {
      // A system unlock: the lock screen comes up over the list, whatever the index says.
      setUnlockRequest((current) => current ?? {});
    }
  }, [router, state]);

  useEffect(() => {
    void runFlow();
    const flowPending = vault.onFlowPending(() => void runFlow());
    return () => flowPending.remove();
  }, [runFlow]);

  // Unlocked: the request is over; the item it named is opened now.
  useEffect(() => {
    if (state !== 'unlocked' || unlockRequest === null) return;
    const itemId = unlockRequest.itemId;
    setUnlockRequest(null);
    if (itemId) router.push({ pathname: '/item/[id]', params: { id: itemId } });
  }, [state, unlockRequest, router]);

  const onTouch = () => {
    const now = Date.now();
    if (state !== 'unlocked' || now - lastTouch.current < TOUCH_INTERVAL_MS) return;
    lastTouch.current = now;
    void vault.touch().catch(() => undefined);
  };

  const requestUnlock = useCallback((itemId?: string) => setUnlockRequest({ itemId }), []);

  const browsable = state === 'locked' && indexOn;
  const setup = state === 'missing' || recoveryKey !== null;
  const locked =
    state === 'locked' && recoveryKey === null && (!browsable || unlockRequest !== null);

  return (
    <VaultContext.Provider value={{ status, refresh, browsable, requestUnlock }}>
      <View style={styles.root} onTouchStart={onTouch}>
        {children}
        {setup || locked ? (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.background }]}>
            {setup ? (
              <SetupScreen
                recoveryKey={recoveryKey}
                onCreated={setRecoveryKey}
                onSaved={() => {
                  setRecoveryKey(null);
                  void refresh();
                }}
              />
            ) : (
              <UnlockScreen
                onUnlocked={() => {
                  void refresh();
                }}
                onCancel={browsable ? () => setUnlockRequest(null) : undefined}
              />
            )}
          </View>
        ) : null}
        {status === null ? (
          <View
            style={[StyleSheet.absoluteFill, styles.center, { backgroundColor: colors.background }]}
          >
            <Loading />
          </View>
        ) : null}
      </View>
    </VaultContext.Provider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
});
