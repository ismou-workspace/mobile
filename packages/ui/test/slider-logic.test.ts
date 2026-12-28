import { describe, expect, it } from 'vitest';
import { snap } from '../src/slider-logic';

describe('snap', () => {
  it('takes the nearest step, within the ends', () => {
    expect(snap(13, 8, 64, 4)).toBe(12);
    expect(snap(2, 8, 64, 4)).toBe(8);
    expect(snap(99, 8, 62, 4)).toBe(62);
  });
});
