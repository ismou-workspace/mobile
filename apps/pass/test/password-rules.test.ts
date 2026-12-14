import { describe, expect, it } from 'vitest';
import { MIN_MASTER_PASSWORD, masterPasswordProblem } from '../src/domain/password-rules';

describe('masterPasswordProblem', () => {
  const long = 'x'.repeat(MIN_MASTER_PASSWORD);

  it('takes a password of the minimum length, typed twice the same', () => {
    expect(masterPasswordProblem(long, long)).toBeNull();
  });

  it('says a short password is short, whatever its repetition', () => {
    expect(masterPasswordProblem('short', 'other')).toBe('short');
    expect(
      masterPasswordProblem(
        'x'.repeat(MIN_MASTER_PASSWORD - 1),
        'x'.repeat(MIN_MASTER_PASSWORD - 1),
      ),
    ).toBe('short');
  });

  it('counts characters, not UTF-16 units', () => {
    const accented = 'é'.repeat(MIN_MASTER_PASSWORD);
    expect(masterPasswordProblem(accented, accented)).toBeNull();
  });

  it('says the two passwords differ', () => {
    expect(masterPasswordProblem(long, `${long}!`)).toBe('mismatch');
  });
});
