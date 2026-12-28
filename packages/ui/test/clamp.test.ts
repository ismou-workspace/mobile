import { describe, expect, it } from 'vitest';
import { clamp } from '../src/clamp';
import { step } from '../src/stepper-logic';

describe('clamp', () => {
  it('keeps a value inside the bounds', () => {
    expect(clamp(5, 1, 10)).toBe(5);
  });

  it('pulls a value below the minimum up to it', () => {
    expect(clamp(-3, 1, 10)).toBe(1);
  });

  it('pulls a value above the maximum down to it', () => {
    expect(clamp(42, 1, 10)).toBe(10);
  });

  it('accepts the bounds themselves', () => {
    expect(clamp(1, 1, 10)).toBe(1);
    expect(clamp(10, 1, 10)).toBe(10);
  });

  it('gives the minimum for NaN', () => {
    expect(clamp(Number.NaN, 1, 10)).toBe(1);
  });

  it('rejects bounds in the wrong order', () => {
    expect(() => clamp(5, 10, 1)).toThrow(RangeError);
  });
});

describe('step', () => {
  it('moves a value by the delta', () => {
    expect(step(8, 1, 4, 16)).toBe(9);
    expect(step(8, -2, 4, 16)).toBe(6);
  });

  it('holds the result within the bounds', () => {
    expect(step(16, 1, 4, 16)).toBe(16);
    expect(step(4, -1, 4, 16)).toBe(4);
    expect(step(15, 5, 4, 16)).toBe(16);
  });
});
