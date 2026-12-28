import { describe, expect, it } from 'vitest';
import { shownFor } from '../src/toast-logic';

describe('how long a toast stays', () => {
  it('is 8 s with Undo, 4 s without, or what was asked', () => {
    expect(shownFor({ message: 'Moved', undo: () => undefined })).toBe(8000);
    expect(shownFor({ message: 'Copied' })).toBe(4000);
    expect(shownFor({ message: 'Copied', duration: 30_000 })).toBe(30_000);
  });
});
