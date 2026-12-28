import { MASTER_PASSWORD_MIN_LENGTH } from '@ismou-workspace/pass-contracts/items';

export type NewPasswordProblem = 'short' | 'weak' | 'mismatch';

/** What is wrong with a new master password, `score` being its strength. */
export function newPasswordProblem(
  password: string,
  confirm: string,
  score: number,
  minimum: number,
): NewPasswordProblem | null {
  if (password.length < MASTER_PASSWORD_MIN_LENGTH) return 'short';
  if (score < minimum) return 'weak';
  return password === confirm ? null : 'mismatch';
}

/** A recovery key is 13 groups of 4 characters, however they are typed. */
export const RECOVERY_KEY_LENGTH = 52;

/** The characters still missing from a typed recovery key; 0 once it is whole (or too long). */
export function missingFromKey(typed: string): number {
  return Math.max(0, RECOVERY_KEY_LENGTH - typed.replace(/[\s-]/g, '').length);
}
