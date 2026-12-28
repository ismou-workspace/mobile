import type { SyncStatus } from '@ismou-workspace/mobile-native-core';

/** What stands in the way of the sync, the one thing the screen says. */
export type SyncNotice = 'blocked' | 'offline' | 'autoSync' | 'failed';

/**
 * `refused`: the person just refused the permission. Before it is ever asked, nothing is blocked:
 * the switch is simply off.
 */
export function noticeOf(
  status: SyncStatus,
  allowed: boolean,
  refused: boolean,
): SyncNotice | null {
  if (!allowed) {
    return refused || (status.enabled && status.lastSyncAt !== null) ? 'blocked' : null;
  }
  if (!status.enabled) return null;
  if (!status.online) return 'offline';
  if (!status.autoSync) return 'autoSync';
  return status.lastError !== null && !status.syncing ? 'failed' : null;
}

/** The whole minutes until the next try, one at least. */
export function minutesUntil(at: number | null, now: number): number {
  return Math.max(1, Math.ceil(((at ?? now) - now) / 60_000));
}
