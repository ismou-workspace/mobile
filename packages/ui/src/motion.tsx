import { createContext, type ReactNode, useContext } from 'react';
import { Easing, useReducedMotion } from 'react-native-reanimated';

export const duration = { quick: 150, move: 220 } as const;

export const easing = {
  quick: Easing.out(Easing.quad),
  move: Easing.bezier(0.2, 0.8, 0.2, 1),
  bounce: Easing.bezier(0.3, 1.3, 0.5, 1),
};

const AccountMotion = createContext(false);

/** The account's "reduced motion", on top of Android's "Remove animations". */
export function MotionPreference({ reduced, children }: { reduced: boolean; children: ReactNode }) {
  return <AccountMotion.Provider value={reduced}>{children}</AccountMotion.Provider>;
}

/** `true` when nothing may move: only opacity changes. */
export function useStill(): boolean {
  const account = useContext(AccountMotion);
  const system = useReducedMotion();
  return account || system;
}
