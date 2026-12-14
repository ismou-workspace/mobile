import { describe, expect, it } from 'vitest';
import { letterOf, markColorIndex } from '../src/letter-mark-logic';

describe('letterOf', () => {
  it('takes the first letter, uppercase', () => {
    expect(letterOf('gmail')).toBe('G');
    expect(letterOf('Ismou')).toBe('I');
  });

  it('ignores surrounding spaces', () => {
    expect(letterOf('   zoom  ')).toBe('Z');
  });

  it('skips punctuation to the first letter or digit', () => {
    expect(letterOf('(work) Slack')).toBe('W');
    expect(letterOf('@2fa')).toBe('2');
  });

  it('keeps a non-Latin letter whole', () => {
    expect(letterOf('éclair')).toBe('É');
    expect(letterOf('Ωmega')).toBe('Ω');
  });

  it('shows ? when the title has no letter or digit', () => {
    expect(letterOf('')).toBe('?');
    expect(letterOf('   ')).toBe('?');
    expect(letterOf('***')).toBe('*');
  });
});

describe('markColorIndex', () => {
  it('stays within [0, count)', () => {
    for (const title of ['a', 'Gmail', 'Ismou account', 'Zoom', '🔑 key']) {
      const index = markColorIndex(title, 6);
      expect(index).toBeGreaterThanOrEqual(0);
      expect(index).toBeLessThan(6);
    }
  });

  it('is deterministic', () => {
    expect(markColorIndex('GitHub', 6)).toBe(markColorIndex('GitHub', 6));
  });

  it('ignores case and surrounding spaces', () => {
    expect(markColorIndex('  GitHub ', 6)).toBe(markColorIndex('github', 6));
  });

  it('spreads different titles over the palette', () => {
    const titles = ['Gmail', 'GitHub', 'Netflix', 'Amazon', 'Spotify', 'Notion', 'Figma', 'Slack'];
    const used = new Set(titles.map((title) => markColorIndex(title, 6)));
    expect(used.size).toBeGreaterThan(1);
  });

  it('always returns 0 for a palette of one colour', () => {
    expect(markColorIndex('anything', 1)).toBe(0);
  });

  it('rejects an empty palette', () => {
    expect(() => markColorIndex('Gmail', 0)).toThrow(RangeError);
    expect(() => markColorIndex('Gmail', 1.5)).toThrow(RangeError);
  });
});
