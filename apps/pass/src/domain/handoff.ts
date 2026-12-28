/*
 * A generated password on its way to the form that saves it: kept in memory, never in a route's address.
 */
let waiting: string | undefined;

export function handOver(password: string): void {
  waiting = password;
}

/** The password waiting, once. */
export function takeOver(): string | undefined {
  const password = waiting;
  waiting = undefined;
  return password;
}
