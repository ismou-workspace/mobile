import type { PendingFlow } from '@ismou-workspace/mobile-pass-vault';
import { useToast } from '@ismou-workspace/mobile-ui';
import { useLocale } from '@ismou-workspace/translations/react';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { languageOf } from '../domain/passphrase';
import { useMessages } from '../translations';
import { vault } from './bridge';
import { fillStrongPassword, neverSaveOn } from './flow-actions';

/** How long "Saved" stays before Pass leaves for the app it came from. */
const SAVED_FOR_MS = 8_000;

/** Ends a flow that has no answer but to close: a saved or an abandoned save. */
const close = () => void vault.completePick({ cancelled: true }).catch(() => undefined);

/**
 * Runs what Android asked of Pass (a pick, an unlock, a strong password, what a save came to).
 * Returns the flow that draws on the lock or over the app: an unlock to save, or a refused save.
 */
export function useSystemFlows(unlocked: boolean, unlockNow: () => void) {
  const t = useMessages();
  const router = useRouter();
  const toast = useToast();
  const locale = useLocale();
  const [flow, setFlow] = useState<PendingFlow | null>(null);
  // A flow stays pending until it is answered: the ones that act by themselves act once.
  const acted = useRef(false);

  const saved = useCallback(
    (caller: Extract<PendingFlow, { kind: 'saved' }>['caller']) => {
      const leave = setTimeout(close, SAVED_FOR_MS);
      toast({
        message: t.saved.done,
        duration: SAVED_FOR_MS,
        action: {
          label: 'web' in caller ? t.saved.neverSite : t.saved.neverApp,
          run: async () => {
            clearTimeout(leave);
            await neverSaveOn(caller).catch(() => toast({ message: t.actions.failed }));
            close();
          },
        },
      });
    },
    [toast, t],
  );

  const run = useCallback(async () => {
    const next = await vault.pendingFlow().catch(() => null);
    setFlow(next);
    if (!next) {
      acted.current = false;
      return;
    }
    if (next.kind === 'unlock') {
      if (unlocked) await vault.completeUnlock().catch(() => undefined);
      else unlockNow();
      return;
    }
    // A pick or a password waits for the open vault; a refused save only draws ([flow]).
    const waits = next.kind === 'generate' && !unlocked;
    if (acted.current || waits || next.kind === 'save-failed') return;
    acted.current = true;
    if (next.kind === 'pick') router.navigate('/picker');
    else if (next.kind === 'saved') saved(next.caller);
    else {
      await fillStrongPassword(next.caller, languageOf(locale)).catch(() =>
        toast({ message: t.actions.failed }),
      );
    }
  }, [router, unlocked, unlockNow, locale, saved, toast, t]);

  useEffect(() => {
    void run();
    const pending = vault.onFlowPending(() => void run());
    const appState = AppState.addEventListener('change', (next) => {
      if (next === 'active') void run();
    });
    return () => {
      pending.remove();
      appState.remove();
    };
  }, [run]);

  return flow;
}
