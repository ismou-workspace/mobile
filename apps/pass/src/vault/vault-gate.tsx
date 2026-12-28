import { colors, Skeleton, useToast } from '@ismou-workspace/mobile-ui';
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
import { BiometricOffer } from '../screens/biometric-offer';
import { SaveFailed } from '../screens/save-failed';
import { SetupScreen } from '../screens/setup';
import { UnlockScreen } from '../screens/unlock';
import { Unreachable } from '../screens/unreachable';
import { useMessages } from '../translations';
import { vault } from './bridge';
import { useSystemFlows } from './use-system-flows';
import { useVaultStatus } from './use-vault-status';

/** How often a touch is passed on to the vault: it resets the idle time the auto-lock counts. */
const TOUCH_INTERVAL_MS = 30_000;

interface Gate {
  unlocked: boolean;
  /** Locked, the suggestion index on: the names are shown, nothing can be copied or changed. */
  browsing: boolean;
  requestUnlock: () => void;
}

const GateContext = createContext<Gate>({
  unlocked: false,
  browsing: false,
  requestUnlock: () => undefined,
});

export const useGate = () => useContext(GateContext);

/**
 * The vault over the whole app: its setup until one exists, its lock while it is locked, unless the person
 * browses the names. The screens stay mounted underneath, so a flow the system opened comes back as it was.
 * Android's flows run here too ([useSystemFlows]).
 */
export function VaultGate({ children }: { children: ReactNode }) {
  const t = useMessages();
  const toast = useToast();
  const { status, failed, refresh } = useVaultStatus();
  const state = status?.state;
  // The recovery key is shown after the setup: the vault is open by then, but the screen stays.
  const [settingUp, setSettingUp] = useState(false);
  const [browse, setBrowse] = useState(false);
  const lastTouch = useRef(0);
  const previous = useRef(state);

  useEffect(() => {
    if (previous.current === 'unlocked' && state === 'locked') {
      toast({ message: t.lock.locked });
    }
    previous.current = state;
    if (state === 'unlocked') setBrowse(false);
  }, [state, toast, t]);

  const unlockNow = useCallback(() => setBrowse(false), []);
  const flow = useSystemFlows(state === 'unlocked', unlockNow);

  const onTouch = () => {
    const now = Date.now();
    if (state !== 'unlocked' || now - lastTouch.current < TOUCH_INTERVAL_MS) return;
    lastTouch.current = now;
    void vault.touch().catch(() => undefined);
  };

  const setup = state === 'missing' || settingUp;
  const locked = state === 'locked' && !settingUp && !browse;

  return (
    <GateContext.Provider
      value={{
        unlocked: state === 'unlocked' && !settingUp,
        browsing: state === 'locked' && browse,
        requestUnlock: unlockNow,
      }}
    >
      <View style={styles.root} onTouchStart={onTouch}>
        {children}
        {setup || locked || status === null ? (
          <View style={[StyleSheet.absoluteFill, styles.over]}>
            {setup ? (
              <SetupScreen
                onCreated={() => setSettingUp(true)}
                onDone={() => {
                  setSettingUp(false);
                  toast({ message: t.setup.ready });
                  void refresh();
                }}
              />
            ) : locked ? (
              <UnlockScreen
                toSave={flow?.kind === 'unlock' && flow.toSave}
                onUnlocked={() => {
                  toast({ message: t.lock.unlocked });
                  void refresh();
                }}
                onBrowse={() => setBrowse(true)}
              />
            ) : failed ? (
              <Unreachable onRetry={() => void refresh()} />
            ) : (
              <Skeleton />
            )}
          </View>
        ) : null}
        {flow?.kind === 'save-failed' ? (
          <View style={[StyleSheet.absoluteFill, styles.over]}>
            <SaveFailed />
          </View>
        ) : null}
        <BiometricOffer unlocked={state === 'unlocked' && !settingUp} />
      </View>
    </GateContext.Provider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  over: { backgroundColor: colors.white },
});
