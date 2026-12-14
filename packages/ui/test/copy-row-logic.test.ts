import { describe, expect, it } from 'vitest';
import { maskValue } from '../src/copy-row-logic';

describe('maskValue', () => {
  it('shows nothing for an empty value', () => {
    expect(maskValue('')).toBe('');
  });

  it('hides a value behind dots', () => {
    expect(maskValue('hunter2')).toMatch(/^•+$/);
    expect(maskValue('hunter2')).not.toContain('hunter');
  });

  it('gives the same mask whatever the length, so the length stays hidden', () => {
    expect(maskValue('a')).toBe(maskValue('a much longer passphrase'));
  });
});
