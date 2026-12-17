/**
 * The rules of a new master password (setup, and a recovery that sets a new one): the web client's,
 * 10 characters at least (here), and hard enough to guess (`strength.ts`, asynchronous).
 */

/** The shortest master password a new vault takes, in characters. */
export const MIN_MASTER_PASSWORD = 10;

export type PasswordProblem = 'short' | 'mismatch';

/** What is wrong with a new master password and its repetition; `null` when it is fine. */
export function masterPasswordProblem(password: string, again: string): PasswordProblem | null {
  if ([...password].length < MIN_MASTER_PASSWORD) return 'short';
  if (password !== again) return 'mismatch';
  return null;
}
