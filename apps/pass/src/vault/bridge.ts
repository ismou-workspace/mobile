/*
 * The vault, as the app calls it: `@ismou-workspace/mobile-pass-vault`, the Expo module over the
 * Kotlin vault (`modules/pass-vault`). The contract is written here, with its types; the module's
 * functions are its own. Every call is a promise: a failure rejects with a `code`.
 */
import * as native from '@ismou-workspace/mobile-pass-vault';
import type { ItemKind, Raw } from '../domain/items';
import type { Caller } from '../domain/linking';
import type { PickKind, PickPurpose } from '../domain/picker';

export type VaultState = 'missing' | 'locked' | 'unlocked';

export interface VaultStatus {
  state: VaultState;
  /** Milliseconds since the person last touched the vault; `null` when it isn't unlocked. */
  idleMillis: number | null;
}

export interface VaultItem {
  id: string;
  vaultId: string;
  revision: number;
  trashed: boolean;
  kind: ItemKind;
  content: Raw;
}

export type VaultErrorCode =
  | 'WRONG_PASSWORD'
  | 'NOT_SET_UP'
  | 'OFFLINE'
  | 'LOCKED'
  | 'REVISION_CONFLICT'
  | 'UNAUTHORIZED'
  | 'UNKNOWN';

/** The flow the system opened the app for: a picker (an item for a caller) or an unlock. */
export type PendingFlow =
  | {
      kind: 'pick';
      pick: {
        kind: PickKind;
        purpose: PickPurpose;
        caller: Caller;
        rpId?: string;
      };
    }
  | { kind: 'unlock' }
  | null;

export type PickResult = { itemId: string; link: 'once' | 'always' } | { cancelled: true };

export interface VaultApi {
  getStatus(): Promise<VaultStatus>;
  setUp(password: string): Promise<{ recoveryKey: string }>;
  unlock(password: string): Promise<void>;
  unlockWithRecoveryKey(recoveryKey: string, newPassword: string): Promise<void>;
  regenerateRecoveryKey(): Promise<{ recoveryKey: string }>;
  lock(): Promise<void>;
  touch(): Promise<void>;
  listItems(): Promise<VaultItem[]>;
  createItem(kind: ItemKind, content: Raw): Promise<VaultItem>;
  updateItem(id: string, content: Raw): Promise<VaultItem>;
  setTrashed(id: string, trashed: boolean): Promise<void>;
  deleteItem(id: string): Promise<void>;
  getSettings(): Promise<Raw>;
  saveSettings(content: Raw): Promise<void>;
  completePick(result: PickResult): Promise<void>;
  completeUnlock(): Promise<void>;
  pendingFlow(): Promise<PendingFlow>;
  /** Subscriptions: the vault's state changes, and a flow the system starts in the app. */
  onVaultChanged(listener: (status: VaultStatus) => void): { remove(): void };
  onFlowPending(listener: (flow: PendingFlow | null) => void): { remove(): void };
}

/**
 * The module, typed by the contract above. The module's own TypeScript surface is being written in
 * parallel: until it exports these, a call fails (its `TypeError` reads as `UNKNOWN`).
 */
export const vault = native as unknown as VaultApi;

const ERROR_CODES: readonly VaultErrorCode[] = [
  'WRONG_PASSWORD',
  'NOT_SET_UP',
  'OFFLINE',
  'LOCKED',
  'REVISION_CONFLICT',
  'UNAUTHORIZED',
  'UNKNOWN',
];

/** The code of a vault failure, `UNKNOWN` for anything else. */
export function vaultErrorCode(error: unknown): VaultErrorCode {
  const code = (error as { code?: unknown } | null)?.code;
  return ERROR_CODES.includes(code as VaultErrorCode) ? (code as VaultErrorCode) : 'UNKNOWN';
}
