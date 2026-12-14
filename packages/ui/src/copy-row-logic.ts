/** The dots that stand for a hidden value: a fixed count, so the value's length stays hidden too. */
const MASK_LENGTH = 8;

/** What a masked value shows in place of itself: nothing when it is empty. */
export function maskValue(value: string): string {
  return value.length === 0 ? '' : '•'.repeat(MASK_LENGTH);
}
