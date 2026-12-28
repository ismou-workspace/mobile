import { type NativeModule, requireNativeModule } from 'expo';

/** The Android providers the Ismou apps sync with. */
export const SYNC_AUTHORITIES = {
  calendar: 'com.android.calendar',
  contacts: 'com.android.contacts',
} as const;

export type SyncAuthority = (typeof SYNC_AUTHORITIES)[keyof typeof SYNC_AUTHORITIES];

export type SyncStatus = {
  /** When the last sync ended well (milliseconds), `null` before the first. */
  lastSyncAt: number | null;
  /** Why the last sync failed, `null` when it went well. */
  lastError: string | null;
  /** How many entries the last sync left on the device. */
  count: number | null;
  /** A sync is running or about to. */
  syncing: boolean;
  /** Android syncs it on its own for the device account. */
  enabled: boolean;
  /** When Android tries again after a failure, `null` when the last sync went well. */
  nextAttemptAt: number | null;
  /** Android's own automatic sync of the phone is on. */
  autoSync: boolean;
  /** The phone reaches the internet. */
  online: boolean;
};

declare class IsmouSyncModule extends NativeModule {
  syncNow(authority: SyncAuthority): Promise<void>;
  enable(authority: SyncAuthority): Promise<void>;
  disable(authority: SyncAuthority): Promise<void>;
  getStatus(authority: SyncAuthority): Promise<SyncStatus>;
}

const native = requireNativeModule<IsmouSyncModule>('IsmouSync');

/** Turns the sync on for the device account, and runs it now. */
export const syncNow = (authority: SyncAuthority) => native.syncNow(authority);

/** Lets Android sync on its own for the device account (every 15 minutes, and on changes). */
export const enableSync = (authority: SyncAuthority) => native.enable(authority);

/** Stops Android syncing on its own for the device account; `syncNow` still works. */
export const disableSync = (authority: SyncAuthority) => native.disable(authority);

export const getSyncStatus = (authority: SyncAuthority) => native.getStatus(authority);
