/** `current` with `digit` appended, when `digit` is one digit and there is room; `current` otherwise. */
export function nextValue(current: string, digit: string, length: number): string {
  if (!/^\d$/.test(digit) || current.length >= length) return current;
  return current + digit;
}

/** Whether `value` holds `length` digits, so the code is entered. */
export function complete(value: string, length: number): boolean {
  return length > 0 && value.length === length && /^\d+$/.test(value);
}
