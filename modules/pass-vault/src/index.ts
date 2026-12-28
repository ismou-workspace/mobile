import { type NativeModule, requireNativeModule } from 'expo';

/** Whether the vault is set up on the account (`missing`), locked, or unlocked; `idleMillis` counts from the last `touch()`. */
export type VaultStatus = { state: 'missing' | 'locked' | 'unlocked'; idleMillis: number | null };

export type ItemKind = 'login' | 'card' | 'identity' | 'note';

/**
 * An item as the app reads it (a `DecryptedItem` of the contracts): its content is the item's JSON, `type`
 * and unknown keys included, so a write keeps them.
 */
export type Item = {
  id: string;
  vaultId: string;
  revision: number;
  trashedAt: string | null;
  createdAt: string;
  updatedAt: string;
  content: Record<string, unknown>;
};

/**
 * The account's items, how many stored ones couldn't be read (they stay stored), and whether they are the
 * copy kept on the phone because the server didn't answer.
 */
export type ItemList = { items: Item[]; unreadable: number; offline: boolean };

export type Vault = { id: string; name: string; color: string; revision: number };

/** A vault to save: without an `id`, a new one is made. */
export type VaultDraft = { id?: string; name: string; color: string };

/** An item of the trash (or a record to restore), at the revision it was left at. */
export type ItemRevision = { id: string; revision: number };

/** What changes in one item of a batch. `revision` is the one read (the server's current one without it). */
export type ItemChange = {
  id: string;
  revision?: number;
  vaultId?: string;
  trashed?: boolean;
  content?: Record<string, unknown>;
};

/** The words of the recovery key's text or PDF, in the app's language. */
export type RecoveryWords = { title: string; note: string; fileName: string };

/** Who the system's flow is for: an app (its package and name) or a web page (its origin). */
export type FlowCaller = { packageName: string; label?: string } | { web: string };

/** A flow the system started in the app, waiting for the app's answer. */
export type PendingFlow =
  | {
      kind: 'pick';
      pick: {
        kind: ItemKind | 'passkey';
        purpose: 'fill' | 'save-login' | 'save-passkey';
        caller: FlowCaller;
        rpId?: string;
      };
    }
  /** `toSave`: a login waits to be written. Answered by `completeUnlock`. */
  | { kind: 'unlock'; toSave: boolean }
  /** A strong password for a new-password field, answered by `completeGenerate`. */
  | { kind: 'generate'; caller: FlowCaller }
  /** A login was saved; answered by a cancelled pick, which closes the app. */
  | { kind: 'saved'; caller: FlowCaller }
  /** The server refused a save: `completeUnlock` tries again, a cancelled pick drops it. */
  | { kind: 'save-failed' };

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
  | 'PASSWORD_DUE'
  | 'UNKNOWN';

/**
 * Why biometric unlock is usable here: `AVAILABLE`, or the reason it is not (a strong biometric is needed).
 * `PASSWORD_DUE`: it is on, but the master password is asked again every two weeks.
 */
export type BiometricReason =
  | 'AVAILABLE'
  | 'NONE_ENROLLED'
  | 'NO_HARDWARE'
  | 'WEAK_ONLY'
  | 'UNAVAILABLE'
  | 'PASSWORD_DUE';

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
  listItems(): Promise<ItemList>;
  indexedItems(): Promise<Item[]>;
  createItem(
    kind: ItemKind,
    content: Record<string, unknown>,
    vaultId: string | null,
  ): Promise<Item>;
  updateItem(id: string, content: Record<string, unknown>, revision: number | null): Promise<Item>;
  changeItems(changes: ItemChange[]): Promise<Item[]>;
  setTrashed(id: string, trashed: boolean): Promise<void>;
  deleteItem(id: string): Promise<void>;
  deleteItems(ids: string[]): Promise<void>;
  emptyTrash(): Promise<void>;
  listVaults(): Promise<Vault[]>;
  saveVault(vault: VaultDraft): Promise<Vault>;
  deleteVault(id: string): Promise<{ items: ItemRevision[] }>;
  restoreVault(vault: Omit<Vault, 'revision'>, items: ItemRevision[]): Promise<Vault>;
  copySecret(value: string): Promise<void>;
  digest(algorithm: 'SHA-1' | 'SHA-256', bytes: Uint8Array): Promise<Uint8Array>;
  shareRecoveryKey(kind: 'text' | 'pdf', words: RecoveryWords): Promise<void>;
  forgetRecoveryKey(): Promise<void>;
  lockWhenAway(minutes: number): Promise<void>;
  awayMinutes(): Promise<number>;
  openAutofillSettings(): Promise<void>;
  openCredentialSettings(): Promise<void>;
  openBiometricEnrolment(): Promise<void>;
  getSettings(): Promise<Record<string, unknown>>;
  saveSettings(content: Record<string, unknown>): Promise<void>;
  completePick(result: PickAnswer): Promise<void>;
  completeGenerate(password: string): Promise<void>;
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

/** Every item of the account, the trash included (`trashedAt`). Rejects `LOCKED` when the vault is locked. */
export const listItems = () => native.listItems();

/** The items the suggestion index keeps, readable while locked (titles, usernames, addresses only); none when the index is off. */
export const indexedItems = () => native.indexedItems();

/** Creates an item of `kind` in `vaultId`, else in the account's first vault. */
export const createItem = (kind: ItemKind, content: Record<string, unknown>, vaultId?: string) =>
  native.createItem(kind, content, vaultId ?? null);

/**
 * Saves an item's content; the item keeps its kind, a changed password goes into its history. Rejects
 * `REVISION_CONFLICT` when the item moved past `revision` (the server's current one without it).
 */
export const updateItem = (id: string, content: Record<string, unknown>, revision?: number) =>
  native.updateItem(id, content, revision ?? null);

/** Changes many items at once: all of them, or none (up to 500; more go 500 at a time). */
export const changeItems = (changes: ItemChange[]) => native.changeItems(changes);

/** Moves an item to the trash, or back out of it. */
export const setTrashed = (id: string, trashed: boolean) => native.setTrashed(id, trashed);

/** Deletes an item for good. */
export const deleteItem = (id: string) => native.deleteItem(id);

/** Deletes items for good, those already gone left out. */
export const deleteItems = (ids: string[]) => native.deleteItems(ids);

export const emptyTrash = () => native.emptyTrash();

/** The vaults, oldest first. */
export const listVaults = () => native.listVaults();

export const saveVault = (vault: VaultDraft) => native.saveVault(vault);

/** Deletes a vault: its items go to the trash, and are named for `restoreVault`. The last vault stays. */
export const deleteVault = (id: string) => native.deleteVault(id);

/** Undoes a deletion: the vault under its former id, and its items out of the trash. */
export const restoreVault = (vault: Omit<Vault, 'revision'>, items: ItemRevision[]) =>
  native.restoreVault(vault, items);

/** Copies a secret: marked sensitive, and taken off the clipboard 30 seconds later. */
export const copySecret = (value: string) => native.copySecret(value);

export const digest = (algorithm: 'SHA-1' | 'SHA-256', bytes: Uint8Array) =>
  native.digest(algorithm, bytes);

/** Hands the recovery key just made to the share sheet (`text`) or to "save as" (`pdf`). */
export const shareRecoveryKey = (kind: 'text' | 'pdf', words: RecoveryWords) =>
  native.shareRecoveryKey(kind, words);

/** Drops the recovery key kept for sharing: call it once its screen is left. */
export const forgetRecoveryKey = () => native.forgetRecoveryKey();

/** The vault locks after `minutes` without use, away from the app included. */
export const lockWhenAway = (minutes: number) => native.lockWhenAway(minutes);

export const awayMinutes = () => native.awayMinutes();

/** The system's "autofill service" picker, for Ismou Pass. */
export const openAutofillSettings = () => native.openAutofillSettings();

/** The system's "passwords and passkeys" screen (Android 14 and later). */
export const openCredentialSettings = () => native.openCredentialSettings();

/** The system's enrolment of a fingerprint or face. */
export const openBiometricEnrolment = () => native.openBiometricEnrolment();

/** The account's settings (the defaults when none were saved). */
export const getSettings = () => native.getSettings();

/** Saves the account's settings. */
export const saveSettings = (content: Record<string, unknown>) => native.saveSettings(content);

/** Answers the pick waiting for the app (the item and how it is linked, or cancelled). */
export const completePick = (result: PickAnswer) => native.completePick(result);

/** Answers a `generate` flow with the password made. */
export const completeGenerate = (password: string) => native.completeGenerate(password);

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
