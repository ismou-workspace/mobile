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
  | 'BIOMETRIC_CANCELLED'
  | 'BIOMETRIC_LOCKED_OUT'
  | 'BIOMETRIC_CHANGED'
  | 'BIOMETRIC_UNAVAILABLE'
  | 'BIOMETRIC_FAILED'
  | 'NEEDS_BIOMETRIC'
  | 'UNKNOWN';

/** Why biometric unlock is usable here: `AVAILABLE`, or the reason it is not (a strong biometric is needed). */
export type BiometricReason =
  | 'AVAILABLE'
  | 'NONE_ENROLLED'
  | 'NO_HARDWARE'
  | 'WEAK_ONLY'
  | 'UNAVAILABLE';

/** Whether Ismou Pass is the device's autofill service: the keyboard and the apps only ask it when it is. */
/** The icons cached now (host to file address), and how many of the asked hosts are still being fetched: ask again while it is not zero. */
export type SiteIcons = { icons: Record<string, string>; pending: number };

export type AutofillStatus = { autofill: boolean; credentials: boolean };

/** The texts of the biometric prompt: its title, its subtitle, and the negative button that answers with the master password. */
export type BiometricPromptText = { title: string; subtitle: string; cancel: string };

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
  indexedItems(): Promise<Item[]>;
  createItem(kind: ItemKind, content: Record<string, unknown>): Promise<Item>;
  updateItem(id: string, content: Record<string, unknown>): Promise<Item>;
  setTrashed(id: string, trashed: boolean): Promise<void>;
  deleteItem(id: string): Promise<void>;
  getSettings(): Promise<Record<string, unknown>>;
  saveSettings(content: Record<string, unknown>): Promise<void>;
  completePick(result: PickAnswer): Promise<void>;
  completeUnlock(): Promise<void>;
  pendingFlow(): Promise<PendingFlow | null>;
  biometricStatus(): Promise<{ available: boolean; enabled: boolean; reason: BiometricReason }>;
  enableBiometricUnlock(text: BiometricPromptText): Promise<void>;
  disableBiometricUnlock(): Promise<void>;
  unlockWithBiometrics(text: BiometricPromptText): Promise<void>;
  suggestionsEnabled(): Promise<boolean>;
  setSuggestionsEnabled(on: boolean): Promise<void>;
  siteIcons(hosts: string[]): Promise<SiteIcons>;
  localFlag(name: string): Promise<boolean>;
  setLocalFlag(name: string, value: boolean): Promise<void>;
  autofillStatus(): Promise<AutofillStatus>;
  changePassword(newPassword: string): Promise<void>;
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

/** The items the suggestion index keeps, readable while locked (titles, usernames, addresses only); none when the index is off. */
export const indexedItems = () => native.indexedItems();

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

/** Whether this phone can use biometrics for the vault (a strong fingerprint or face) and whether the vault key is sealed for them here. Rejects `UNAUTHORIZED` without an account. */
export const biometricStatus = () => native.biometricStatus();

/** Turns biometric unlock on: the vault must be unlocked; one biometric check seals its key on this device. Rejects `BIOMETRIC_CANCELLED` when the check is cancelled (it stays off). */
export const enableBiometricUnlock = (text: BiometricPromptText) =>
  native.enableBiometricUnlock(text);

/** Turns biometric unlock off here: the sealed key is deleted. The master password still works. */
export const disableBiometricUnlock = () => native.disableBiometricUnlock();

/** Unlocks with a biometric check. Rejects `BIOMETRIC_CHANGED` when a fingerprint or face was enrolled since (biometric unlock is then off), `BIOMETRIC_CANCELLED` when the person answers with the master password instead. */
export const unlockWithBiometrics = (text: BiometricPromptText) =>
  native.unlockWithBiometrics(text);

/** Whether the suggestion index is on: the locked autofill and list read it. On only with biometric unlock turned on. */
export const suggestionsEnabled = () => native.suggestionsEnabled();

/** Turns the suggestion index on (the vault must be unlocked, and biometric unlock on: `NEEDS_BIOMETRIC` otherwise) or off (its file is deleted). */
export const setSuggestionsEnabled = (on: boolean) => native.setSuggestionsEnabled(on);

/**
 * The file:// address of each cached site icon of [hosts] (public host names only), keyed by host. Missing icons are fetched
 * first, four at a time; nothing is fetched or returned while the "show sites' icons" setting is off. Works while locked.
 */
export const siteIcons = (hosts: string[]) => native.siteIcons(hosts);

/** A flag of this device, never synced: a question the person answered here. False until set. */
export const localFlag = (name: string) => native.localFlag(name);

export const setLocalFlag = (name: string, value: boolean) => native.setLocalFlag(name, value);

/** Whether Ismou Pass is the device's autofill service, and its Credential Manager provider (`credentials`: Android 14 and later). */
/** Whether Ismou Pass is the device's autofill service. */
export const autofillStatus = () => native.autofillStatus();

/** Changes the master password, the vault key staying: the vault must be unlocked (`LOCKED`), the server must answer (`OFFLINE`). */
export const changePassword = (newPassword: string) => native.changePassword(newPassword);

/** The flow waiting for the app, if one was started. The app reads it at start and on `flowPending`. */
export const pendingFlow = () => native.pendingFlow();

/** Calls `listener` when the vault's state changes (unlock, lock, set up). */
export const onVaultChanged = (listener: (status: VaultStatus) => void) =>
  native.addListener('vaultChanged', listener);

/** Calls `listener` when the system starts a flow in the app, or `null` when it is answered. */
export const onFlowPending = (listener: (flow: PendingFlow | null) => void) =>
  native.addListener('flowPending', (event) => listener(event.flow));
