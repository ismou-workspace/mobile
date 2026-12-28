/* What a press on the microphone means: a tap dictates, holding it records until released. */

/** Held this long, the press records instead of tapping. */
export const HOLD_MS = 250;
/** Sliding left this far cancels, in dp. */
export const CANCEL_DP = 80;
/** Less sound than this sends nothing. */
export const MIN_SOUND_MS = 400;

export type Release = 'cancel' | 'too-short' | 'send';

/** Whether the finger, `dx` from where it pressed (left is negative), has cancelled. */
export const cancels = (dx: number) => dx <= -CANCEL_DP;

/** What lifting the finger does after a hold that recorded for `millis`. */
export function releaseOf(dx: number, millis: number): Release {
  if (cancels(dx)) return 'cancel';
  return millis < MIN_SOUND_MS ? 'too-short' : 'send';
}
