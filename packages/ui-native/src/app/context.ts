import type { IsmouAccount } from '@ismou-workspace/mobile-account';
import { createContext, useContext } from 'react';
import type { AppMarkName } from '../theme/design-tokens';

/** Which app this is: its mark (and with it, its primary) and its name. */
export type IsmouAppInfo = { app: AppMarkName; name: string };

export const AppContext = createContext<IsmouAppInfo>({ app: 'core', name: 'Ismou' });

export function useIsmouApp(): IsmouAppInfo {
  return useContext(AppContext);
}

export const AccountContext = createContext<IsmouAccount | null>(null);

/** The device's account, inside `AccountGate` (where it is signed in). */
export function useAccount(): IsmouAccount {
  const account = useContext(AccountContext);
  if (!account) throw new Error('useAccount is used outside AccountGate');
  return account;
}
