import { describe, expect, it } from 'vitest';
import { complete, nextValue } from '../src/code-field-logic';

describe('nextValue', () => {
  it('appends a digit while there is room', () => {
    expect(nextValue('', '4', 6)).toBe('4');
    expect(nextValue('12', '3', 6)).toBe('123');
  });

  it('stops at the length', () => {
    expect(nextValue('123456', '7', 6)).toBe('123456');
  });

  it('ignores anything that is not one digit', () => {
    expect(nextValue('12', 'a', 6)).toBe('12');
    expect(nextValue('12', '34', 6)).toBe('12');
    expect(nextValue('12', '', 6)).toBe('12');
    expect(nextValue('12', ' ', 6)).toBe('12');
  });
});

describe('complete', () => {
  it('is true when every box holds a digit', () => {
    expect(complete('123456', 6)).toBe(true);
  });

  it('is false while a box is empty', () => {
    expect(complete('12345', 6)).toBe(false);
    expect(complete('', 6)).toBe(false);
  });

  it('is false for anything but digits', () => {
    expect(complete('12a456', 6)).toBe(false);
  });

  it('is false for an empty length', () => {
    expect(complete('', 0)).toBe(false);
  });
});
