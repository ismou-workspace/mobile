import { describe, expect, it } from 'vitest';
import { marked } from '../src/conversations/marked';
import { suggestionsOf } from '../src/suggestions';
import { dayLabel } from '../src/thread/day-label';

const words = { today: 'Today', yesterday: 'Yesterday' };
const now = new Date(2026, 11, 28, 9);

describe('the thread', () => {
  it('names today and yesterday, and dates the rest', () => {
    expect(dayLabel('2026-12-28', now, 'en', words)).toBe('Today');
    expect(dayLabel('2026-12-27', now, 'en', words)).toBe('Yesterday');
    expect(dayLabel('2026-11-03', now, 'en-GB', words)).toBe('3 November');
    expect(dayLabel('2025-11-03', now, 'en-GB', words)).toBe('3 November 2025');
  });

  it('suggests one question per shape reached, in order, five at most', () => {
    expect(suggestionsOf(['note', 'event', 'event', 'record'], true)).toEqual([
      'event',
      'note',
      'web',
    ]);
    expect(suggestionsOf(['note', 'file', 'person', 'message', 'event'], true)).toHaveLength(5);
  });

  it('marks the words a search found', () => {
    expect(marked('The Vet visit', 'vet')).toEqual([
      { text: 'The ', found: false },
      { text: 'Vet', found: true },
      { text: ' visit', found: false },
    ]);
    expect(marked('a (b)', '(b)').at(-1)).toEqual({ text: '(b)', found: true });
  });
});
