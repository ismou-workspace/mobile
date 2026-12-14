/*
 * When the vault locks itself: after this long without the person touching it. The vault counts the
 * idle time (`VaultStatus.idleMillis`); these are the rules the app shows and checks against it.
 */

/** The choices of the auto-lock setting, in minutes: five minutes to four hours. */
export const AUTO_LOCK_CHOICES = [5, 15, 30, 60, 120, 240] as const;

export const DEFAULT_AUTO_LOCK_MINUTES = 15;

/** The setting, when it is one of the choices; the default otherwise. */
export function autoLockMinutesOf(value: unknown): number {
  return (AUTO_LOCK_CHOICES as readonly number[]).includes(value as number)
    ? (value as number)
    : DEFAULT_AUTO_LOCK_MINUTES;
}

/** The idle time after which the vault locks, in milliseconds. */
export function autoLockMillis(minutes: number): number {
  return minutes * 60_000;
}

/** Milliseconds left before the vault locks itself, given its idle time (0 once it is due). */
export function millisUntilAutoLock(idleMillis: number, minutes: number): number {
  return Math.max(0, autoLockMillis(minutes) - Math.max(0, idleMillis));
}

/** Whether the vault has been idle long enough to lock. An unknown idle time (`null`) is not due. */
export function isAutoLockDue(idleMillis: number | null, minutes: number): boolean {
  return idleMillis !== null && idleMillis >= autoLockMillis(minutes);
}
