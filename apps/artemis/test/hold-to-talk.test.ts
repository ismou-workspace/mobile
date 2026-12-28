import { describe, expect, it } from 'vitest';
import { CANCEL_DP, cancels, MIN_SOUND_MS, releaseOf } from '../src/composer/hold-to-talk';

describe('holding the microphone', () => {
  it('sends what was recorded once released', () => {
    expect(releaseOf(0, MIN_SOUND_MS)).toBe('send');
    expect(releaseOf(-CANCEL_DP + 1, 2000)).toBe('send');
  });

  it('cancels once slid left far enough, however long it recorded', () => {
    expect(cancels(-CANCEL_DP)).toBe(true);
    expect(cancels(CANCEL_DP)).toBe(false);
    expect(releaseOf(-CANCEL_DP, 2000)).toBe('cancel');
  });

  it('sends nothing under 400 ms of sound', () => {
    expect(releaseOf(0, MIN_SOUND_MS - 1)).toBe('too-short');
  });
});
