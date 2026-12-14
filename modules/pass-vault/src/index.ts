import { type NativeModule, requireNativeModule } from 'expo';

/** Whether the vault is set up on the account (`missing`), locked, or unlocked; `idleMillis` counts from the last `touch()`. */
export type VaultStatus = { state: 'missing' | 'locked' | 'unlocked'; idleMillis: number | null };

export type ItemKind = 'login' | 'card' | 'identity' | 'note';

/** An item as the app reads it: its content is the item's JSON, unknown keys included, so a write keeps them. */
export type Item = {
  id: string;
  vaultId: string;
  revision: number;
  trashed: boolean;
  kind: ItemKind;
  content: Record<string, unknown>;
};

/** A flow the system started in the app, waiting for the app's answer (`completePick`, `completeUnlock`). */
export type PendingFlow =
  | {
      kind: 'pick';
      pick: {
        kind: ItemKind | 'passkey';
        purpose: 'fill' | 'save-login' | 'save-passkey';
        caller: { packageName: string } | { web: string };
        rpId?: string;
      };
    }
  | { kind: 'unlock' };

/** The answer to a pick: an item, linked just this time (`once`) or always (`always`), or cancelled. */
export type PickAnswer = { itemId: string; link: 'once' | 'always' } | { cancelled: true };

/**
 * The codes a rejected call carries (`error.code`). `WRONG_PASSWORD` is also the answer to a wrong
 * recovery key; `UNKNOWN` covers anything else, whose message is a fixed sentence.
 */
export type VaultErrorCode =
  | 'WRONG_PASSWORD'
  | 'NOT_SET_UP'
  | 'OFFLINE'
  | 'LOCKED'
  | 'REVISION_CONFLICT'
  | 'UNAUTHORIZED'
  | 'UNKNOWN';

type Events = {
  vaultChanged(event: VaultStatus): void;
  flowPending(event: { flow: PendingFlow | null }): void;
};

declare class PassVaultModule extends NativeModule<Events> {
  getStatus(): Promise<VaultStatus>;
  setUp(password: string): Promise<{ recoveryKey: string }>;
  unlock(password: string): Promise<void>;
  unlockWithRecoveryKey(recoveryKey: string, newPassword: string): Promise<void>;
  regenerateRecoveryKey(): Promise<{ recoveryKey: string }>;
  lock(): Promise<void>;
  touch(): Promise<void>;
  listItems(): Promise<Item[]>;
  createItem(kind: ItemKind, content: Record<string, unknown>): Promise<Item>;
  updateItem(id: string, content: Record<string, unknown>): Promise<Item>;
  setTrashed(id: string, trashed: boolean): Promise<void>;
  deleteItem(id: string): Promise<void>;
  getSettings(): Promise<Record<string, unknown>>;
  saveSettings(content: Record<string, unknown>): Promise<void>;
  completePick(result: PickAnswer): Promise<void>;
  completeUnlock(): Promise<void>;
  pendingFlow(): Promise<PendingFlow | null>;
}

const native = requireNativeModule<PassVaultModule>('PassVault');

/** Whether the vault is missing, locked or unlocked. Rejects `UNAUTHORIZED` when the device has no Ismou account. */
export const getStatus = () => native.getStatus();

/** Sets the vault up with a master password. Resolves with the recovery key, to show the person once. */
export const setUp = (password: string) => native.setUp(password);

/** Unlocks with the master password (`WRONG_PASSWORD` when it is wrong). */
export const unlock = (password: string) => native.unlock(password);

/** Unlocks with the recovery key and sets a new master password (the key's wraps stay the same). */
export const unlockWithRecoveryKey = (recoveryKey: string, newPassword: string) =>
  native.unlockWithRecoveryKey(recoveryKey, newPassword);

/** Makes a new recovery key, to show the person once: the old one stops working. Rejects `LOCKED` when the vault is locked, `OFFLINE` when the server can't be reached. */
export const regenerateRecoveryKey = () => native.regenerateRecoveryKey();

/** Forgets the vault key. */
export const lock = () => native.lock();

/** Records activity: the auto-lock counts idle time from here. */
export const touch = () => native.touch();

/** Every item of the account, the trash included (`trashed`). Rejects `LOCKED` when the vault is locked. */
export const listItems = () => native.listItems();

/** Creates an item of `kind` in the account's default vault. */
export const createItem = (kind: ItemKind, content: Record<string, unknown>) =>
  native.createItem(kind, content);

/** Saves an item's content; the item keeps its kind. Rejects `REVISION_CONFLICT` when it changed since it was read. */
export const updateItem = (id: string, content: Record<string, unknown>) =>
  native.updateItem(id, content);

/** Moves an item to the trash, or back out of it. */
export const setTrashed = (id: string, trashed: boolean) => native.setTrashed(id, trashed);

/** Deletes an item for good. */
export const deleteItem = (id: string) => native.deleteItem(id);

/** The account's settings (the defaults when none were saved). */
export const getSettings = () => native.getSettings();

/** Saves the account's settings. */
export const saveSettings = (content: Record<string, unknown>) => native.saveSettings(content);

/** Answers the pick waiting for the app (the item and how it is linked, or cancelled). */
export const completePick = (result: PickAnswer) => native.completePick(result);

/** Answers the unlock the system asked for; the vault must be unlocked first. */
export const completeUnlock = () => native.completeUnlock();

/** The flow waiting for the app, if one was started. The app reads it at start and on `flowPending`. */
export const pendingFlow = () => native.pendingFlow();

/** Calls `listener` when the vault's state changes (unlock, lock, set up). */
export const onVaultChanged = (listener: (status: VaultStatus) => void) =>
  native.addListener('vaultChanged', listener);

/** Calls `listener` when the system starts a flow in the app, or `null` when it is answered. */
export const onFlowPending = (listener: (flow: PendingFlow | null) => void) =>
  native.addListener('flowPending', (event) => listener(event.flow));
